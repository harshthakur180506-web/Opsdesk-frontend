import { HttpErrorResponse } from '@angular/common/http';
import {
  changePasswordForm,
  emailLoginForm,
  employeeLoginForm,
  forgotPasswordForm,
  linkPasswordForm,
  registrationForm,
} from './auth-forms';
import { fieldError, mapFieldErrors } from './form-feedback';
import { safeReturnUrl, takeFragmentToken } from './auth-route';

describe('auth form validation and backend errors', () => {
  function error(field: string) {
    return new HttpErrorResponse({
      status: 400,
      error: {
        message: 'Validation failed',
        details: [{ field, messages: ['Backend field error'] }],
      },
    });
  }

  it('validates email login and maps invalid email details', () => {
    const form = emailLoginForm();
    form.setValue({ email: 'not-email', password: 'secret' });
    expect(form.invalid).toBe(true);
    form.controls.email.setValue('user@example.test');
    expect(form.valid).toBe(true);
    expect(mapFieldErrors(form, error('email'))).toBe(true);
    expect(fieldError(form.controls.email)).toBe('Backend field error');
  });

  it('requires employee login code and maps its field errors', () => {
    const form = employeeLoginForm();
    form.setValue({ organizationSlug: '   ', employeeCode: 'EMP0001', password: 'secret' });
    expect(form.invalid).toBe(true);
    form.controls.organizationSlug.setValue('example-org');
    expect(form.valid).toBe(true);
    expect(mapFieldErrors(form, error('employeeCode'))).toBe(true);
    expect(fieldError(form.controls.employeeCode)).toBe('Backend field error');
  });

  it('checks registration password length and confirmation and maps slug errors', () => {
    const form = registrationForm();
    form.patchValue({
      organizationName: 'Example',
      ownerFullName: 'Owner',
      ownerEmail: 'owner@example.test',
    });
    form.controls.password.setValue('short');
    form.controls.confirmation.setValue('short');
    expect(fieldError(form.controls.password)).toBe('Use 10 to 72 characters.');
    form.controls.password.setValue('x'.repeat(72));
    expect(fieldError(form.controls.confirmation)).toBe('Passwords must match.');
    form.controls.confirmation.setValue('x'.repeat(72));
    expect(form.valid).toBe(true);
    expect(mapFieldErrors(form, error('organizationSlug'))).toBe(true);
    expect(fieldError(form.controls.organizationSlug)).toBe('Backend field error');
  });

  it('validates forgot-password email and maps its field error', () => {
    const form = forgotPasswordForm();
    form.controls.email.setValue('invalid');
    expect(form.invalid).toBe(true);
    form.controls.email.setValue('person@example.test');
    expect(form.valid).toBe(true);
    expect(mapFieldErrors(form, error('email'))).toBe(true);
    expect(fieldError(form.controls.email)).toBe('Backend field error');
  });

  it.each([
    ['invitation', true, 'password'],
    ['reset', false, 'newPassword'],
  ] as const)(
    'validates the %s password and maps its OpenAPI field name',
    (_mode, invitation, field) => {
      const form = linkPasswordForm(invitation);
      form.controls[field].setValue('x'.repeat(73));
      expect(form.controls[field].hasError('passwordLength')).toBe(true);
      form.controls[field].setValue('a-new-password');
      form.controls.confirmation.setValue('a-new-password');
      expect(form.valid).toBe(true);
      expect(mapFieldErrors(form, error(field))).toBe(true);
      expect(fieldError(form.controls[field])).toBe('Backend field error');
    },
  );

  it('requires the current password for change and handles its server error', () => {
    const form = changePasswordForm();
    form.patchValue({ newPassword: 'a-new-password', confirmation: 'a-new-password' });
    expect(form.invalid).toBe(true);
    form.controls.currentPassword.setValue('current-password');
    expect(form.valid).toBe(true);
    expect(mapFieldErrors(form, error('currentPassword'))).toBe(true);
    expect(fieldError(form.controls.currentPassword)).toBe('Backend field error');
  });
});

describe('auth URL handling', () => {
  it('reads a fragment token and replaces the history entry without the fragment', () => {
    const state = { navigationId: 7 };
    const replaceState = vi.fn();
    const location = {
      hash: '#token=opaque%2Dtoken',
      pathname: '/reset-password',
      search: '?source=email',
    };
    expect(takeFragmentToken(location, { state, replaceState })).toBe('opaque-token');
    expect(replaceState).toHaveBeenCalledExactlyOnceWith(state, '', '/reset-password?source=email');
    expect(takeFragmentToken({ ...location, hash: '' }, { state, replaceState })).toBeNull();
  });

  it('keeps redirects inside the application', () => {
    expect(safeReturnUrl('/account/password')).toBe('/account/password');
    expect(safeReturnUrl('//example.test')).toBe('/');
    expect(safeReturnUrl('/\\example.test')).toBe('/');
    expect(safeReturnUrl('https://example.test')).toBe('/');
  });
});
