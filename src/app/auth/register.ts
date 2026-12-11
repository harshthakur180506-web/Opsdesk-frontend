import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from './auth-api';
import type { RegistrationResult } from './auth-api';
import { registrationForm } from './auth-forms';
import { fieldError, FormFeedback, readApiError, setFieldError } from './form-feedback';
import { PasswordField } from './password-field';

@Component({
  selector: 'app-register',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PasswordField,
  ],
  template: `
    <section class="auth-panel auth-panel-wide" aria-labelledby="register-title">
      @if (result(); as registration) {
        <h1 id="register-title">Organisation created</h1>
        <p role="status">
          {{ registration.organization.name }} is ready. Sign in with
          {{ registration.owner.email }} and the password you just set.
        </p>
        <a mat-flat-button routerLink="/login">Go to sign in</a>
      } @else {
        <h1 id="register-title">Register an organisation</h1>
        <form
          #element
          class="auth-form"
          [formGroup]="form"
          (ngSubmit)="submit(element)"
          novalidate
          [attr.aria-busy]="feedback.busy()"
        >
          <mat-form-field appearance="outline">
            <mat-label>Organisation name</mat-label>
            <input
              matInput
              name="organizationName"
              autocomplete="organization"
              formControlName="organizationName"
              required
            />
            <mat-error>{{ fieldError(form.controls.organizationName) }}</mat-error>
          </mat-form-field>
          <div class="field-grid">
            <mat-form-field appearance="outline">
              <mat-label>Owner name</mat-label>
              <input
                matInput
                name="ownerFullName"
                autocomplete="name"
                formControlName="ownerFullName"
                required
              />
              <mat-error>{{ fieldError(form.controls.ownerFullName) }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Owner email</mat-label>
              <input
                matInput
                type="email"
                name="ownerEmail"
                autocomplete="username"
                formControlName="ownerEmail"
                required
              />
              <mat-error>{{ fieldError(form.controls.ownerEmail) }}</mat-error>
            </mat-form-field>
          </div>
          <div class="field-grid">
            <app-password-field
              name="password"
              label="Password"
              hint="10 to 72 characters"
              [control]="form.controls.password"
            />
            <app-password-field
              name="confirmation"
              label="Confirm password"
              [control]="form.controls.confirmation"
            />
          </div>
          <div class="field-grid">
            <mat-form-field appearance="outline">
              <mat-label>Country code (optional)</mat-label>
              <input
                matInput
                name="countryCode"
                autocomplete="country"
                placeholder="IN"
                formControlName="countryCode"
              />
              <mat-error>{{ fieldError(form.controls.countryCode) }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Timezone (optional)</mat-label>
              <input
                matInput
                name="timezone"
                placeholder="Asia/Kolkata"
                formControlName="timezone"
              />
              <mat-error>{{ fieldError(form.controls.timezone) }}</mat-error>
            </mat-form-field>
          </div>
          <details [open]="advancedOpen()" (toggle)="rememberAdvanced($event)">
            <summary>Advanced settings</summary>
            <mat-form-field appearance="outline">
              <mat-label>Organisation code (optional)</mat-label>
              <input
                matInput
                name="organizationSlug"
                formControlName="organizationSlug"
                autocapitalize="none"
              />
              <mat-hint>Leave blank to use a code based on the organisation name.</mat-hint>
              <mat-error>{{ fieldError(form.controls.organizationSlug) }}</mat-error>
            </mat-form-field>
          </details>
          @if (feedback.message()) {
            <p class="error-message" role="alert" tabindex="-1">{{ feedback.message() }}</p>
          }
          <button mat-flat-button type="submit" [disabled]="feedback.busy()">
            {{ feedback.busy() ? 'Creating…' : 'Create organisation' }}
          </button>
        </form>
        <div class="page-links"><a routerLink="/login">Back to sign in</a></div>
      }
    </section>
  `,
})
export class Register {
  private readonly api = inject(AuthApi);
  protected readonly form = registrationForm();
  protected readonly feedback = new FormFeedback();
  protected readonly fieldError = fieldError;
  protected readonly result = signal<RegistrationResult | null>(null);
  protected readonly advancedOpen = signal(false);

  protected rememberAdvanced(event: Event): void {
    if (event.target instanceof HTMLDetailsElement) this.advancedOpen.set(event.target.open);
  }

  protected async submit(element: HTMLFormElement): Promise<void> {
    if (this.form.controls.organizationSlug.invalid) this.advancedOpen.set(true);
    if (!this.feedback.begin(this.form, element)) return;
    const values = this.form.getRawValue();
    try {
      const result = await firstValueFrom(
        this.api.register({
          organizationName: values.organizationName.trim(),
          ownerFullName: values.ownerFullName.trim(),
          ownerEmail: values.ownerEmail.trim(),
          password: values.password,
          organizationSlug: values.organizationSlug || undefined,
          countryCode: values.countryCode.trim().toUpperCase() || undefined,
          timezone: values.timezone.trim() || undefined,
        }),
      );
      this.form.reset();
      this.result.set(result);
    } catch (error) {
      const { status, message } = readApiError(error);
      if (status === 409 && message) {
        if (/slug/i.test(message)) setFieldError(this.form.controls.organizationSlug, message);
        else if (/email/i.test(message)) setFieldError(this.form.controls.ownerEmail, message);
      }
      this.feedback.fail(this.form, element, error, {
        409: 'An organisation or owner account already uses these details.',
      });
      if (this.form.controls.organizationSlug.invalid) this.advancedOpen.set(true);
    } finally {
      this.feedback.busy.set(false);
    }
  }
}
