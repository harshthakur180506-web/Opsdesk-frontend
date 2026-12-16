import { PageHeader, EmptyState, ErrorState, Skeleton } from '../shared/ui/components';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthStore } from '../auth/auth-store';
import { FormFeedback, fieldError } from '../auth/form-feedback';
import { AdminApi } from './admin-api';
import type { DepartmentResponseDto, EmployeeResponseDto } from './admin-api.generated';
import { employeeForm, invitationMessage, mapAdminError, rolesFor } from './admin-forms';
import { EMPLOYMENT_TYPES, RequestState } from './list-state';
import { ManagerPicker } from './manager-picker';

@Component({
  imports: [
    PageHeader,
    EmptyState,
    ErrorState,
    Skeleton,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ManagerPicker,
  ],
  templateUrl: './employee-form.html',
})
export class EmployeeForm {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthStore);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly id = computed(() => this.params().get('id'));
  protected readonly canListDepartments = computed(() =>
    this.auth.user()?.permissions.includes('department.read'),
  );
  protected readonly canRead = computed(() =>
    this.auth.user()?.permissions.includes('employee.read'),
  );
  protected readonly roles = computed(() => rolesFor(this.auth.user()?.roleCode));
  protected readonly employee = new RequestState<EmployeeResponseDto>();
  protected readonly departments = new RequestState<DepartmentResponseDto[]>();
  protected readonly form = employeeForm();
  protected readonly feedback = new FormFeedback();
  protected readonly types = EMPLOYMENT_TYPES;
  protected readonly fieldError = fieldError;
  protected readonly notice = signal('');
  protected readonly createdId = signal('');

  constructor() {
    effect(() => {
      if (this.id()) {
        this.form.controls.email.disable();
        this.loadEmployee();
      }
    });
    effect(() => {
      if (this.canListDepartments()) this.loadDepartments();
    });
  }

  protected hasDepartment(id: string) {
    return this.departments.data()?.some((department) => department.id === id) ?? false;
  }

  protected loadDepartments() {
    void this.departments.load(() => this.api.departmentOptions(true));
  }

  protected loadEmployee() {
    const id = this.id();
    if (!id) return;
    void this.employee.load(async () => {
      const employee = await this.api.employee(id);
      if (id === this.id())
        this.form.patchValue({
          firstName: employee.firstName,
          lastName: employee.lastName,
          departmentId: employee.departmentId ?? null,
          jobTitle: employee.jobTitle ?? '',
          joiningDate: employee.joiningDate.slice(0, 10),
          employmentType:
            this.types.find((type) => type === employee.employmentType) ?? 'FULL_TIME',
        });
      return employee;
    });
  }

  protected async submit(element: HTMLFormElement) {
    if (this.createdId() || !this.feedback.begin(this.form, element)) return;
    this.notice.set('');
    const {
      firstName,
      lastName,
      email,
      departmentId,
      jobTitle,
      employmentType,
      joiningDate,
      roleCode,
      reportingManagerId,
    } = this.form.getRawValue();
    const profile = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      employmentType,
      joiningDate,
    };
    const id = this.id();
    try {
      if (id) {
        const previous = this.employee.data();
        const updated = await this.api.updateEmployee(id, {
          ...profile,
          jobTitle: jobTitle.trim() || null,
          ...(departmentId !== (previous?.departmentId ?? null) ? { departmentId } : {}),
        });
        this.employee.data.set(updated);
        this.notice.set('Employee details saved.');
      } else if (this.roles().includes(roleCode)) {
        const result = await this.api.createEmployee({
          ...profile,
          email: email.trim(),
          departmentId: departmentId ?? undefined,
          jobTitle: jobTitle.trim() || undefined,
          roleCode,
          reportingManagerId: reportingManagerId ?? undefined,
        });
        this.createdId.set(result.id);
        this.notice.set(invitationMessage(result.invitationDelivery));
      }
    } catch (error) {
      if (mapAdminError(this.form, error, 'employee')) {
        this.feedback.message.set('Check the highlighted fields.');
        this.feedback.focusError(this.form, element);
      } else this.feedback.fail(this.form, element, error);
    } finally {
      this.feedback.busy.set(false);
    }
  }
}
