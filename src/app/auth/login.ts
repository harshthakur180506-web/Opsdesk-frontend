import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';
import { AuthStore } from './auth-store';
import { emailLoginForm, employeeLoginForm } from './auth-forms';
import { fieldError, FormFeedback } from './form-feedback';
import { safeReturnUrl } from './auth-route';
import { PasswordField } from './password-field';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatTabsModule,
    PasswordField,
  ],
  template: `
    <section class="auth-panel" aria-labelledby="login-title">
      <h1 id="login-title">Sign in</h1>
      @if (notice) {
        <p class="notice" role="status">{{ notice }}</p>
      }
      <mat-tab-group
        aria-label="Sign-in method"
        animationDuration="0ms"
        [selectedIndex]="mode()"
        (selectedIndexChange)="selectMode($event)"
      >
        <mat-tab label="Email">
          <ng-template matTabContent>
            <form
              #emailElement
              class="auth-form tab-form"
              [formGroup]="emailForm"
              (ngSubmit)="submit(emailElement, false)"
              novalidate
              [attr.aria-busy]="feedback.busy()"
            >
              <mat-form-field appearance="outline">
                <mat-label>Email address</mat-label>
                <input
                  matInput
                  type="email"
                  name="email"
                  autocomplete="username"
                  formControlName="email"
                  required
                />
                <mat-error>{{ fieldError(emailForm.controls.email) }}</mat-error>
              </mat-form-field>
              <app-password-field
                name="password"
                label="Password"
                autocomplete="current-password"
                [control]="emailForm.controls.password"
              />
              @if (feedback.message()) {
                <p class="error-message" role="alert" tabindex="-1">{{ feedback.message() }}</p>
              }
              <button mat-flat-button type="submit" [disabled]="feedback.busy()">
                {{ feedback.busy() ? 'Signing in…' : 'Sign in' }}
              </button>
            </form>
          </ng-template>
        </mat-tab>
        <mat-tab label="Employee ID">
          <ng-template matTabContent>
            <form
              #employeeElement
              class="auth-form tab-form"
              [formGroup]="employeeForm"
              (ngSubmit)="submit(employeeElement, true)"
              novalidate
              [attr.aria-busy]="feedback.busy()"
            >
              <mat-form-field appearance="outline">
                <mat-label>Organisation code</mat-label>
                <input
                  matInput
                  name="organizationSlug"
                  formControlName="organizationSlug"
                  autocapitalize="none"
                  required
                />
                <mat-error>{{ fieldError(employeeForm.controls.organizationSlug) }}</mat-error>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Employee ID</mat-label>
                <input
                  matInput
                  name="employeeCode"
                  autocomplete="username"
                  formControlName="employeeCode"
                  required
                />
                <mat-error>{{ fieldError(employeeForm.controls.employeeCode) }}</mat-error>
              </mat-form-field>
              <app-password-field
                name="password"
                label="Password"
                autocomplete="current-password"
                [control]="employeeForm.controls.password"
              />
              @if (feedback.message()) {
                <p class="error-message" role="alert" tabindex="-1">{{ feedback.message() }}</p>
              }
              <button mat-flat-button type="submit" [disabled]="feedback.busy()">
                {{ feedback.busy() ? 'Signing in…' : 'Sign in' }}
              </button>
            </form>
          </ng-template>
        </mat-tab>
      </mat-tab-group>
      <div class="page-links">
        <a routerLink="/forgot-password">Forgot password?</a>
        <a routerLink="/register">Register an organisation</a>
      </div>
    </section>
  `,
})
export class Login {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly feedback = new FormFeedback();
  protected readonly emailForm = emailLoginForm();
  protected readonly employeeForm = employeeLoginForm();
  protected readonly fieldError = fieldError;
  protected readonly mode = signal(0);
  protected readonly notice = this.route.snapshot.queryParamMap.has('signOutFailed')
    ? 'This browser signed out locally. The server did not confirm sign-out.'
    : this.route.snapshot.queryParamMap.has('sessionUnavailable')
      ? 'Your session could not be restored. Try signing in again.'
      : '';

  protected selectMode(mode: number): void {
    this.mode.set(mode);
    this.feedback.message.set('');
  }

  protected async submit(element: HTMLFormElement, employee: boolean): Promise<void> {
    const form = employee ? this.employeeForm : this.emailForm;
    if (!this.feedback.begin(form, element)) return;
    try {
      await this.auth.login(form.getRawValue());
      this.emailForm.controls.password.reset();
      this.employeeForm.controls.password.reset();
      await this.router.navigateByUrl(
        safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')),
      );
    } catch (error) {
      this.feedback.fail(form, element, error, { 401: 'Invalid credentials' });
    } finally {
      this.feedback.busy.set(false);
    }
  }
}
