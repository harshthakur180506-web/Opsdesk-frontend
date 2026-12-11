import { FormControl, FormGroup, Validators } from '@angular/forms';
import type { ValidatorFn } from '@angular/forms';

const requiredText: ValidatorFn = (control) =>
  typeof control.value === 'string' && control.value.trim() ? null : { required: true };

const passwordLength: ValidatorFn = (control) => {
  const size = typeof control.value === 'string' ? [...control.value].length : 0;
  return size >= 10 && size <= 72 ? null : { passwordLength: true };
};

function field(...validators: ValidatorFn[]) {
  return new FormControl('', { nonNullable: true, validators });
}

function passwordPair() {
  const newPassword = field(Validators.required, passwordLength);
  const confirmation = field(Validators.required, (control) =>
    control.value === newPassword.value ? null : { match: true },
  );
  newPassword.valueChanges.subscribe(() =>
    confirmation.updateValueAndValidity({ emitEvent: false }),
  );
  return { newPassword, confirmation };
}

export function emailLoginForm() {
  return new FormGroup({
    email: field(Validators.required, Validators.email),
    password: field(Validators.required),
  });
}

export function employeeLoginForm() {
  return new FormGroup({
    organizationSlug: field(requiredText),
    employeeCode: field(requiredText),
    password: field(Validators.required),
  });
}

export function registrationForm() {
  const { newPassword, confirmation } = passwordPair();
  return new FormGroup({
    organizationName: field(requiredText, (control) =>
      typeof control.value === 'string' && control.value.trim().length >= 2
        ? null
        : { minlength: true },
    ),
    ownerFullName: field(requiredText),
    ownerEmail: field(Validators.required, Validators.email),
    password: newPassword,
    confirmation,
    organizationSlug: field(Validators.pattern(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/)),
    countryCode: field(Validators.pattern(/^[a-zA-Z]{2}$/)),
    timezone: field(),
  });
}

export function forgotPasswordForm() {
  return new FormGroup({ email: field(Validators.required, Validators.email) });
}

export function linkPasswordForm(invitation: boolean) {
  const { newPassword, confirmation } = passwordPair();
  return new FormGroup({
    [invitation ? 'password' : 'newPassword']: newPassword,
    confirmation,
  });
}

export function changePasswordForm() {
  return new FormGroup({ currentPassword: field(Validators.required), ...passwordPair() });
}
