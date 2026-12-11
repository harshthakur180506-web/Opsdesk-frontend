import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { AuthStore } from './auth-store';
import { changePasswordForm } from './auth-forms';
import { FormFeedback, readApiError, setFieldError } from './form-feedback';
import { PasswordField } from './password-field';

@Component({
  selector: 'app-account-password',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, PasswordField],
  template: `
    <section class="auth-panel" aria-labelledby="password-title">
      <h1 id="password-title">Change password</h1>
      @if (changed()) {
        <p class="success-message" role="status">Your password was changed.</p>
      }
      <form
        #element
        class="auth-form"
        [formGroup]="form"
        (ngSubmit)="submit(element)"
        novalidate
        [attr.aria-busy]="feedback.busy()"
      >
        <app-password-field
          name="currentPassword"
          label="Current password"
          autocomplete="current-password"
          [control]="form.controls.currentPassword"
        />
        <app-password-field
          name="newPassword"
          label="New password"
          hint="10 to 72 characters"
          [control]="form.controls.newPassword"
        />
        <app-password-field
          name="confirmation"
          label="Confirm new password"
          [control]="form.controls.confirmation"
        />
        @if (feedback.message()) {
          <p class="error-message" role="alert" tabindex="-1">{{ feedback.message() }}</p>
        }
        <button mat-flat-button type="submit" [disabled]="feedback.busy()">
          {{ feedback.busy() ? 'Saving…' : 'Change password' }}
        </button>
      </form>
      <div class="page-links"><a routerLink="/">Back to dashboard</a></div>
    </section>
  `,
})
export class AccountPassword {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  protected readonly form = changePasswordForm();
  protected readonly feedback = new FormFeedback();
  protected readonly changed = signal(false);

  protected async submit(element: HTMLFormElement): Promise<void> {
    this.changed.set(false);
    if (!this.feedback.begin(this.form, element)) return;
    const { currentPassword, newPassword } = this.form.getRawValue();
    try {
      await this.auth.changePassword({ currentPassword, newPassword });
      this.form.reset();
      this.changed.set(true);
    } catch (error) {
      const { status, message } = readApiError(error);
      if (status === 401 && !this.auth.user()) {
        await this.router.navigate(['/login'], { queryParams: { returnUrl: '/account/password' } });
      } else if (status === 401 && message === 'Current password is incorrect') {
        setFieldError(this.form.controls.currentPassword, message);
        this.feedback.focusError(this.form, element);
      } else {
        this.feedback.fail(this.form, element, error);
      }
    } finally {
      this.feedback.busy.set(false);
    }
  }
}
