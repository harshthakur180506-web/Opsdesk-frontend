import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, inject, Injector, signal } from '@angular/core';
import type { AbstractControl, FormGroup } from '@angular/forms';

const RATE_LIMIT = 'Too many attempts. Try again later.';

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : undefined;
}

export function readApiError(error: unknown) {
  const response = error instanceof HttpErrorResponse ? error : undefined;
  const body = record(response?.error);
  const message = body?.['message'];
  const details = body?.['details'];
  return {
    status: response?.status ?? 0,
    message: typeof message === 'string' ? message : undefined,
    details: Array.isArray(details) ? (details as unknown[]) : [],
  };
}

export function mapFieldErrors(form: FormGroup, error: unknown): boolean {
  let mapped = false;
  for (const detail of readApiError(error).details) {
    const field = record(detail);
    const name = field?.['field'];
    const messages = field?.['messages'];
    if (typeof name !== 'string' || !Object.hasOwn(form.controls, name) || !Array.isArray(messages))
      continue;
    const message = messages.find((value): value is string => typeof value === 'string');
    const control = form.get(name);
    if (control && message) {
      setFieldError(control, message);
      mapped = true;
    }
  }
  return mapped;
}

export function setFieldError(control: AbstractControl, message: string): void {
  control.setErrors({ ...control.errors, server: message });
  control.markAsTouched();
}

export function fieldError(control: AbstractControl): string {
  const serverMessage: unknown = control.getError('server');
  if (typeof serverMessage === 'string') return serverMessage;
  if (control.hasError('required')) return 'This field is required.';
  if (control.hasError('email')) return 'Enter a valid email address.';
  if (control.hasError('match')) return 'Passwords must match.';
  if (control.hasError('passwordLength')) return 'Use 10 to 72 characters.';
  if (control.hasError('minlength')) return 'Enter at least 2 characters.';
  if (control.hasError('pattern')) return 'Check the format of this field.';
  return 'Check this field.';
}

export class FormFeedback {
  private readonly injector = inject(Injector);
  readonly busy = signal(false);
  readonly message = signal('');

  begin(form: FormGroup, element: HTMLFormElement): boolean {
    if (this.busy()) return false;
    this.message.set('');
    if (form.invalid) {
      form.markAllAsTouched();
      this.focusError(form, element);
      return false;
    }
    this.busy.set(true);
    return true;
  }

  fail(
    form: FormGroup,
    element: HTMLFormElement,
    error: unknown,
    messages: Record<number, string> = {},
  ): void {
    const { status, message } = readApiError(error);
    const mapped = mapFieldErrors(form, error);
    this.message.set(
      status === 429
        ? RATE_LIMIT
        : mapped
          ? 'Check the highlighted fields.'
          : (messages[status] ??
            (status >= 400 && status < 500 ? message : undefined) ??
            'Something went wrong. Try again.'),
    );
    this.focusError(form, element);
  }

  focusError(form: FormGroup, element: HTMLFormElement): void {
    afterNextRender(
      () => {
        const input = [
          ...element.querySelectorAll<HTMLElement>(
            'input[name], select[name], textarea[name], button[name]',
          ),
        ].find((field) => form.get(field.getAttribute('name') ?? '')?.invalid);
        (input ?? element.querySelector<HTMLElement>('[role="alert"]'))?.focus();
      },
      { injector: this.injector },
    );
  }
}
