import { FormControl, FormGroup, Validators } from '@angular/forms';
import type { ValidatorFn } from '@angular/forms';
import { readApiError, setFieldError } from '../auth/form-feedback';
import type { CreateEmployeeDto, UpdateEmployeeDto } from './admin-api.generated';

export function rolesFor(role: string | undefined): NonNullable<CreateEmployeeDto['roleCode']>[] {
  if (role === 'ORG_ADMIN') return ['ORG_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE'];
  if (role === 'HR_ADMIN') return ['MANAGER', 'EMPLOYEE'];
  return [];
}

export const requiredText: ValidatorFn = (control) =>
  typeof control.value === 'string' && control.value.trim() ? null : { required: true };

export function employeeForm() {
  return new FormGroup({
    firstName: new FormControl('', {
      nonNullable: true,
      validators: [requiredText, Validators.maxLength(100)],
    }),
    lastName: new FormControl('', {
      nonNullable: true,
      validators: [requiredText, Validators.maxLength(100)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    departmentId: new FormControl<string | null>(null),
    jobTitle: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] }),
    employmentType: new FormControl<NonNullable<CreateEmployeeDto['employmentType']>>('FULL_TIME', {
      nonNullable: true,
    }),
    joiningDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    roleCode: new FormControl<NonNullable<CreateEmployeeDto['roleCode']>>('EMPLOYEE', {
      nonNullable: true,
    }),
    reportingManagerId: new FormControl<string | null>(null),
  });
}

export function mapAdminError(
  form: FormGroup,
  error: unknown,
  target: 'department' | 'employee' | 'manager',
): boolean {
  const { status, message } = readApiError(error);
  if (status === 409 && target === 'department') {
    setFieldError(form.get('name')!, 'A department with this name already exists.');
    return true;
  }
  if (status === 409 && target === 'employee' && message?.toLowerCase().includes('email')) {
    setFieldError(form.get('email')!, 'An account already uses this email address.');
    return true;
  }
  const manager = form.get('reportingManagerId');
  if (manager && status === 409 && message?.toLowerCase().includes('cycle')) {
    setFieldError(manager, 'This assignment would create a circular reporting line.');
    return true;
  }
  if (
    manager &&
    status === 400 &&
    message &&
    /reporting manager|report to themselves/i.test(message)
  ) {
    setFieldError(manager, 'Choose an active employee other than this employee as manager.');
    return true;
  }
  if (status === 400 && target === 'employee' && message?.toLowerCase().includes('department')) {
    setFieldError(form.get('departmentId')!, 'Choose an active department.');
    return true;
  }
  return false;
}

export function statusError(error: unknown): string | undefined {
  const { status, message } = readApiError(error);
  return status === 409 && message?.toLowerCase().includes('direct reports')
    ? 'Reassign this manager’s active direct reports before changing their status.'
    : undefined;
}

export function invitationMessage(
  delivery: 'accepted' | 'failed' | 'disabled' | 'simulated',
): string {
  switch (delivery) {
    case 'accepted':
      return 'Invitation email accepted by the mail relay.';
    case 'failed':
      return 'The invitation was created, but the email failed. You can resend it.';
    case 'disabled':
      return 'The invitation was created. Email delivery is disabled.';
    case 'simulated':
      return 'The invitation was created. Email delivery was simulated.';
  }
}

export type EmploymentStatus = NonNullable<UpdateEmployeeDto['employmentStatus']>;
