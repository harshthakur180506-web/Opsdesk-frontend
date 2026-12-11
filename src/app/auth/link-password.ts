import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from './auth-api';
import { AuthStore } from './auth-store';
import { linkPasswordForm } from './auth-forms';
import { takeFragmentToken } from './auth-route';
import { FormFeedback, readApiError, setFieldError } from './form-feedback';
import { PasswordField } from './password-field';

@Component({
  selector: 'app-link-password',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, PasswordField],
  template: `
    <section class="auth-panel" aria-labelledby="link-title">
      <h1 id="link-title">{{ invitation ? 'Accept invitation' : 'Reset password' }}</h1>
      @if (complete()) {
        <p role="status">Your password is set. You can now sign in.</p>
        <a mat-flat-button routerLink="/login">Go to sign in</a>
      } @else if (!hasToken()) {
        <p #linkError class="error-message" role="alert" tabindex="-1">
          This {{ invitation ? 'invitation' : 'password reset' }} link is missing, expired, or
          already used.
        </p>
        @if (invitation) {
          <p>Ask your administrator to send a new invitation.</p>
        } @else {
          <a mat-flat-button routerLink="/forgot-password">Request a new reset link</a>
        }
      } @else {
        <p>Choose a new password for your OpsDesk account.</p>
        <form
          #element
          class="auth-form"
          [formGroup]="form"
          (ngSubmit)="submit(element)"
          novalidate
          [attr.aria-busy]="feedback.busy()"
        >
          <app-password-field
            [name]="passwordName"
            label="New password"
            hint="10 to 72 characters"
            [control]="form.controls[passwordName]"
          />
          <app-password-field
            name="confirmation"
            label="Confirm password"
            [control]="form.controls.confirmation"
          />
          @if (feedback.message()) {
            <p class="error-message" role="alert" tabindex="-1">{{ feedback.message() }}</p>
          }
          <button mat-flat-button type="submit" [disabled]="feedback.busy()">
            {{ feedback.busy() ? 'Saving…' : invitation ? 'Accept invitation' : 'Reset password' }}
          </button>
        </form>
      }
      @if (!complete()) {
        <div class="page-links"><a routerLink="/login">Back to sign in</a></div>
      }
    </section>
  `,
})
export class LinkPassword {
  private readonly api = inject(AuthApi);
  private readonly auth = inject(AuthStore);
  private readonly injector = inject(Injector);
  private readonly browser = inject(DOCUMENT).defaultView;
  private readonly token = signal(
    this.browser ? takeFragmentToken(this.browser.location, this.browser.history) : null,
  );
  private readonly linkError = viewChild<ElementRef<HTMLElement>>('linkError');
  protected readonly invitation = inject(ActivatedRoute).snapshot.data['invitation'] === true;
  protected readonly passwordName = this.invitation ? 'password' : 'newPassword';
  protected readonly form = linkPasswordForm(this.invitation);
  protected readonly feedback = new FormFeedback();
  protected readonly complete = signal(false);
  protected readonly hasToken = computed(() => Boolean(this.token()));

  constructor() {
    if (!this.token()) this.focusLinkError();
  }

  protected async submit(element: HTMLFormElement): Promise<void> {
    const token = this.token();
    if (!token || !this.feedback.begin(this.form, element)) return;
    const password = this.form.controls[this.passwordName].value;
    try {
      if (this.invitation) await firstValueFrom(this.api.acceptInvitation({ token, password }));
      else {
        await firstValueFrom(this.api.resetPassword({ token, newPassword: password }));
        this.auth.clearSession();
      }
      this.form.reset();
      this.token.set(null);
      this.complete.set(true);
    } catch (error) {
      const { status, details, message } = readApiError(error);
      if (status === 400 && message?.includes('72 UTF-8 bytes')) {
        setFieldError(this.form.controls[this.passwordName], message);
        this.feedback.focusError(this.form, element);
      } else if (status === 400 && (!details.length || message?.includes('reset token'))) {
        this.token.set(null);
        this.form.reset();
        this.focusLinkError();
      } else {
        this.feedback.fail(this.form, element, error);
      }
    } finally {
      this.feedback.busy.set(false);
    }
  }

  private focusLinkError(): void {
    afterNextRender(() => this.linkError()?.nativeElement.focus(), { injector: this.injector });
  }
}
