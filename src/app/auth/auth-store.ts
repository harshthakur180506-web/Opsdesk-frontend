import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Observable } from 'rxjs';
import { AuthApi } from './auth-api';
import type {
  ChangePassword,
  CurrentUser,
  EmailLogin,
  EmployeeLogin,
  LoginSession,
} from './auth-api';
import { readApiError } from './form-feedback';

interface Session {
  token: string;
  user: CurrentUser;
}

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly api = inject(AuthApi);
  private readonly session = signal<Session | null>(null);
  private refreshInFlight?: Promise<Session>;
  private restoreAttempted = false;
  private generation = 0;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly restoring = signal(false);
  readonly profileUnavailable = signal(false);

  async login(credentials: EmailLogin | EmployeeLogin): Promise<void> {
    const generation = ++this.generation;
    const auth = await firstValueFrom(
      'employeeCode' in credentials
        ? this.api.employeeLogin(credentials)
        : this.api.login(credentials),
    );
    await this.setSession(auth, generation);
    this.restoreAttempted = true;
  }

  async restore(): Promise<boolean> {
    if (this.session()) return true;
    if (this.restoreAttempted && !this.refreshInFlight) return false;
    this.restoreAttempted = true;
    try {
      await this.refresh();
      return Boolean(this.session());
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) return false;
      throw error;
    }
  }

  async changePassword(body: ChangePassword): Promise<void> {
    const generation = this.generation;
    const auth = await this.authorized(
      (token) => this.api.changePassword(body, token),
      (error) => readApiError(error).message !== 'Current password is incorrect',
    );
    await this.setSession(auth, generation);
  }

  async logout(allDevices: boolean): Promise<void> {
    try {
      if (allDevices) {
        await this.authorized((token) => this.api.logoutAll(token));
      } else {
        await firstValueFrom(this.api.logout());
      }
    } finally {
      this.clearSession();
    }
  }

  clearSession(): void {
    this.generation++;
    this.restoreAttempted = true;
    this.session.set(null);
    this.profileUnavailable.set(false);
  }

  async retryProfile(): Promise<void> {
    const generation = this.generation;
    const user = await this.authorized((token) => this.api.me(token));
    const session = this.session();
    if (session && generation === this.generation) {
      this.session.set({ ...session, user });
      this.profileUnavailable.set(false);
    }
  }

  private async setSession(auth: LoginSession, generation: number): Promise<Session> {
    if (generation !== this.generation) throw new Error('Session changed');
    const session: Session = {
      token: auth.accessToken,
      user: { ...auth.user, permissions: [] },
    };
    let current = session;
    let unavailable = false;
    try {
      const user = await firstValueFrom(this.api.me(auth.accessToken));
      current = { ...session, user };
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        if (generation === this.generation) this.clearSession();
        throw error;
      }
      unavailable = true;
    }
    if (generation !== this.generation) throw new Error('Session changed');
    this.session.set(current);
    this.profileUnavailable.set(unavailable);
    return current;
  }

  private refresh(): Promise<Session> {
    if (this.refreshInFlight) return this.refreshInFlight;
    const generation = this.generation;
    this.restoring.set(true);
    this.refreshInFlight = firstValueFrom(this.api.refresh())
      .then((auth) => this.setSession(auth, generation))
      .catch((error: unknown) => {
        if (generation === this.generation) this.session.set(null);
        throw error;
      })
      .finally(() => {
        this.refreshInFlight = undefined;
        this.restoring.set(false);
      });
    return this.refreshInFlight;
  }

  private async authorized<T>(
    request: (token: string) => Observable<T>,
    retry: (error: unknown) => boolean = () => true,
  ): Promise<T> {
    const session = this.session();
    if (!session) throw new HttpErrorResponse({ status: 401 });
    try {
      return await firstValueFrom(request(session.token));
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !retry(error)) {
        throw error;
      }
      const current = this.session();
      if (!current) throw error;
      const renewed = current.token !== session.token ? current : await this.refresh();
      return firstValueFrom(request(renewed.token));
    }
  }
}
