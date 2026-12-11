import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { paths } from './auth-api.generated';

type AuthPost<Path extends keyof paths> = paths[Path] extends { post: infer Operation }
  ? Operation
  : never;
type JsonBody<Operation> = Operation extends {
  requestBody: { content: { 'application/json': infer Body } };
}
  ? Body
  : never;
type JsonResponse<Operation, Status extends number> = Operation extends {
  responses: Record<Status, { content: { 'application/json': infer Body } }>;
}
  ? Body
  : never;

export type EmailLogin = JsonBody<AuthPost<'/api/v1/auth/login'>>;
export type EmployeeLogin = JsonBody<AuthPost<'/api/v1/auth/login/employee'>>;
export type Registration = JsonBody<AuthPost<'/api/v1/auth/register-organization'>>;
export type RegistrationResult = JsonResponse<AuthPost<'/api/v1/auth/register-organization'>, 201>;
export type Invitation = JsonBody<AuthPost<'/api/v1/auth/accept-invitation'>>;
export type ForgotPassword = JsonBody<AuthPost<'/api/v1/auth/forgot-password'>>;
export type ResetPassword = JsonBody<AuthPost<'/api/v1/auth/reset-password'>>;
export type ChangePassword = JsonBody<AuthPost<'/api/v1/auth/change-password'>>;
export type LoginSession = JsonResponse<AuthPost<'/api/v1/auth/login'>, 200>;
export type CurrentUser = JsonResponse<paths['/api/v1/auth/me']['get'], 200>;

const cookies = { withCredentials: true };
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  login(body: EmailLogin) {
    return this.http.post<LoginSession>('/api/v1/auth/login', body, cookies);
  }

  employeeLogin(body: EmployeeLogin) {
    return this.http.post<LoginSession>('/api/v1/auth/login/employee', body, cookies);
  }

  register(body: Registration) {
    return this.http.post<RegistrationResult>('/api/v1/auth/register-organization', body);
  }

  acceptInvitation(body: Invitation) {
    return this.http.post<unknown>('/api/v1/auth/accept-invitation', body);
  }

  forgotPassword(body: ForgotPassword) {
    return this.http.post<unknown>('/api/v1/auth/forgot-password', body);
  }

  resetPassword(body: ResetPassword) {
    return this.http.post<void>('/api/v1/auth/reset-password', body, cookies);
  }

  changePassword(body: ChangePassword, token: string) {
    return this.http.post<LoginSession>('/api/v1/auth/change-password', body, {
      ...cookies,
      headers: bearer(token),
    });
  }

  me(token: string) {
    return this.http.get<CurrentUser>('/api/v1/auth/me', { headers: bearer(token) });
  }

  refresh() {
    return this.http.post<LoginSession>('/api/v1/auth/refresh', null, cookies);
  }

  logout() {
    return this.http.post<void>('/api/v1/auth/logout', null, cookies);
  }

  logoutAll(token: string) {
    return this.http.post<void>('/api/v1/auth/logout-all', null, {
      ...cookies,
      headers: bearer(token),
    });
  }
}
