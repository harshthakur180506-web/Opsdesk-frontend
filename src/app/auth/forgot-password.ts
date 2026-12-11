import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from './auth-api';
import { forgotPasswordForm } from './auth-forms';
import { fieldError, FormFeedback } from './form-feedback';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <section class="auth-panel" aria-labelledby="forgot-title">
      <h1 id="forgot-title">Forgot password?</h1>
      @if (complete()) {
        <p role="status">
          If an account exists for that email, you’ll receive a password reset link.
        </p>
      } @else {
        <p>Enter the email address for your OpsDesk account.</p>
        <form
          #element
          class="auth-form"
          [formGroup]="form"
          (ngSubmit)="submit(element)"
          novalidate
          [attr.aria-busy]="feedback.busy()"
        >
          <mat-form-field appearance="outline">
            <mat-label>Email address</mat-label>
            <input
              matInput
              type="email"
              name="email"
              formControlName="email"
              autocomplete="username"
              required
            />
            <mat-error>{{ fieldError(form.controls.email) }}</mat-error>
          </mat-form-field>
          @if (feedback.message()) {
            <p class="error-message" role="alert" tabindex="-1">{{ feedback.message() }}</p>
          }
          <button mat-flat-button type="submit" [disabled]="feedback.busy()">
            {{ feedback.busy() ? 'Requesting…' : 'Send reset link' }}
          </button>
        </form>
      }
      <div class="page-links"><a routerLink="/login">Back to sign in</a></div>
    </section>
  `,
})
export class ForgotPassword {
  private readonly api = inject(AuthApi);
  protected readonly form = forgotPasswordForm();
  protected readonly feedback = new FormFeedback();
  protected readonly fieldError = fieldError;
  protected readonly complete = signal(false);

  protected async submit(element: HTMLFormElement): Promise<void> {
    if (!this.feedback.begin(this.form, element)) return;
    try {
      await firstValueFrom(
        this.api.forgotPassword({ email: this.form.controls.email.value.trim() }),
      );
      this.complete.set(true);
    } catch (error) {
      this.feedback.fail(this.form, element, error);
    } finally {
      this.feedback.busy.set(false);
    }
  }
}
