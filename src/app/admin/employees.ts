import {
  PageHeader,
  StatusChip,
  EmptyState,
  ErrorState,
  Skeleton,
  DataTable,
} from '../shared/ui/components';
import { Component, computed, effect, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { convertToParamMap, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { AuthStore } from '../auth/auth-store';
import { AdminApi } from './admin-api';
import type { DepartmentResponseDto, PaginatedEmployeesResponseDto } from './admin-api.generated';
import {
  EMPLOYEE_ROLES,
  EMPLOYMENT_STATUSES,
  RequestState,
  employeeQuery,
  updateList,
  useListUrl,
} from './list-state';

@Component({
  imports: [
    PageHeader,
    StatusChip,
    EmptyState,
    ErrorState,
    Skeleton,
    DataTable,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
  ],
  templateUrl: './employees.html',
})
export class Employees {
  private readonly api = inject(AdminApi);
  protected readonly permissions = computed(() => this.auth.user()?.permissions ?? []);
  private readonly auth = inject(AuthStore);
  private readonly url = useListUrl();
  protected readonly query = computed(() => employeeQuery(this.url.params()));
  protected readonly state = new RequestState<PaginatedEmployeesResponseDto>();
  protected readonly departments = new RequestState<DepartmentResponseDto[]>();
  protected readonly roles = EMPLOYEE_ROLES;
  protected readonly statuses = EMPLOYMENT_STATUSES;
  protected readonly filters = inject(FormBuilder).nonNullable.group({
    search: '',
    departmentId: '',
    employmentStatus: '',
    roleCode: '',
    sortBy: 'createdAt',
    sortOrder: 'DESC',
  });

  constructor() {
    effect(() => {
      const query = this.query();
      this.filters.reset({
        search: query.search ?? '',
        departmentId: query.departmentId ?? '',
        employmentStatus: query.employmentStatus ?? '',
        roleCode: query.roleCode ?? '',
        sortBy: query.sortBy ?? 'createdAt',
        sortOrder: query.sortOrder,
      });
      this.reload();
    });
    effect(() => {
      if (this.permissions().includes('department.read')) this.loadDepartments();
    });
  }

  protected reload() {
    void this.state.load(() => this.api.employees(this.query()));
  }
  protected loadDepartments() {
    void this.departments.load(() => this.api.departmentOptions());
  }

  protected apply() {
    const filters = this.filters.getRawValue();
    const query = employeeQuery(convertToParamMap(filters));
    void this.url.set(updateList(query, { limit: this.query().limit }));
  }

  protected page(page: number, limit: number) {
    void this.url.set(updateList(this.query(), { page, limit }));
  }

  protected departmentName(id: string | null | undefined) {
    return id
      ? (this.departments.data()?.find((department) => department.id === id)?.name ?? id)
      : '—';
  }
}
