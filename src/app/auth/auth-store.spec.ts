import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthStore } from './auth-store';

const user = {
  id: 'employee-id',
  email: 'employee@example.test',
  fullName: 'Test Employee',
  roleCode: 'EMPLOYEE',
  organizationId: 'organisation-id',
};

describe('AuthStore', () => {
  let auth: AuthStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  async function finishSession(path: string, token: string) {
    const response = http.expectOne(path);
    expect(response.request.withCredentials).toBe(true);
    response.flush({ accessToken: token, user });
    await Promise.resolve();
    const profile = http.expectOne('/api/v1/auth/me');
    expect(profile.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    profile.flush({ ...user, permissions: ['department.read'] });
  }

  it('uses the refresh cookie once across simultaneous startup checks', async () => {
    const first = auth.restore();
    const second = auth.restore();
    await finishSession('/api/v1/auth/refresh', 'refreshed-token');
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(auth.user()?.permissions).toEqual(['department.read']);
  });

  it('replaces the token after a password change and never writes to either browser storage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const login = auth.login({ email: user.email, password: 'old-test-password' });
    await finishSession('/api/v1/auth/login', 'initial-token');
    await login;
    const change = auth.changePassword({
      currentPassword: 'old-test-password',
      newPassword: 'new-test-password',
    });
    const update = http.expectOne('/api/v1/auth/change-password');
    expect(update.request.headers.get('Authorization')).toBe('Bearer initial-token');
    update.flush({ accessToken: 'replacement-token', user });
    const profile = await vi.waitFor(() => http.expectOne('/api/v1/auth/me'));
    expect(profile.request.headers.get('Authorization')).toBe('Bearer replacement-token');
    profile.flush({ ...user, permissions: [] });
    await change;

    const logout = auth.logout(true);
    const request = http.expectOne('/api/v1/auth/logout-all');
    expect(request.request.headers.get('Authorization')).toBe('Bearer replacement-token');
    request.flush(null, { status: 204, statusText: 'No Content' });
    await logout;
    expect(auth.user()).toBeNull();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('clears the local session when regular sign-out fails', async () => {
    const login = auth.login({ email: user.email, password: 'test-password' });
    await finishSession('/api/v1/auth/login', 'initial-token');
    await login;
    const logout = auth.logout(false);
    http.expectOne('/api/v1/auth/logout').flush(null, { status: 503, statusText: 'Unavailable' });
    await expect(logout).rejects.toMatchObject({ status: 503 });
    expect(auth.user()).toBeNull();
    expect(await auth.restore()).toBe(false);
  });
});
