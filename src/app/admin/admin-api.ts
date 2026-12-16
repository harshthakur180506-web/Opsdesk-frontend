import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthStore } from '../auth/auth-store';
import type {
  CreateDepartmentDto,
  CreateEmployeeDto,
  CreateEmployeeResponseDto,
  DepartmentResponseDto,
  EmployeeResponseDto,
  PaginatedDepartmentsResponseDto,
  PaginatedEmployeesResponseDto,
  PaginatedEmployeeReportingResponseDto,
  ResendInvitationResponseDto,
  UpdateDepartmentDto,
  UpdateEmployeeDto,
  paths,
} from './admin-api.generated';

export interface Pagination {
  page: number;
  limit: number;
}
interface ListPagination extends Pagination {
  sortOrder: 'ASC' | 'DESC';
}
export type DepartmentQuery = paths['/api/v1/departments']['get']['query'] & ListPagination;
export type EmployeeQuery = paths['/api/v1/employees']['get']['query'] & ListPagination;

@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthStore);

  departments(query: DepartmentQuery) {
    return this.get<PaginatedDepartmentsResponseDto>('/api/v1/departments', { ...query });
  }

  async departmentOptions(activeOnly = false): Promise<DepartmentResponseDto[]> {
    const query: DepartmentQuery = {
      page: 1,
      limit: 100,
      sortOrder: 'ASC',
      sortBy: 'name',
      isActive: activeOnly ? true : undefined,
    };
    const first = await this.departments(query);
    const departments = [...first.data];
    for (let page = 2; page <= first.meta.totalPages; page++) {
      departments.push(...(await this.departments({ ...query, page })).data);
    }
    return departments;
  }

  createDepartment(input: CreateDepartmentDto) {
    return this.write<DepartmentResponseDto>('POST', '/api/v1/departments', input);
  }

  department(id: string) {
    return this.get<DepartmentResponseDto>(`/api/v1/departments/${encodeURIComponent(id)}`);
  }

  updateDepartment(id: string, input: UpdateDepartmentDto) {
    return this.write<DepartmentResponseDto>(
      'PATCH',
      `/api/v1/departments/${encodeURIComponent(id)}`,
      input,
    );
  }

  employees(query: EmployeeQuery) {
    return this.get<PaginatedEmployeesResponseDto>('/api/v1/employees', { ...query });
  }

  employee(id: string) {
    return this.get<EmployeeResponseDto>(this.employeePath(id));
  }

  createEmployee(input: CreateEmployeeDto) {
    return this.write<CreateEmployeeResponseDto>('POST', '/api/v1/employees', input);
  }

  updateEmployee(id: string, input: UpdateEmployeeDto) {
    return this.write<EmployeeResponseDto>('PATCH', this.employeePath(id), input);
  }

  resend(id: string) {
    return this.write<ResendInvitationResponseDto>(
      'POST',
      `${this.employeePath(id)}/resend-invitation`,
      null,
    );
  }

  reports(id: string, page: Pagination) {
    return this.get<PaginatedEmployeeReportingResponseDto>(
      `${this.employeePath(id)}/direct-reports`,
      { ...page },
    );
  }

  chain(id: string, page: Pagination) {
    return this.get<PaginatedEmployeeReportingResponseDto>(
      `${this.employeePath(id)}/reporting-chain`,
      { ...page },
    );
  }

  myReports(page: Pagination) {
    return this.get<PaginatedEmployeeReportingResponseDto>('/api/v1/me/direct-reports', {
      ...page,
    });
  }

  private employeePath(id: string): string {
    return `/api/v1/employees/${encodeURIComponent(id)}`;
  }

  private get<T>(path: string, query: Record<string, string | number | boolean | undefined> = {}) {
    const params: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) params[key] = value;
    }
    return this.auth.authorized((token) =>
      this.http.get<T>(path, {
        headers: { Authorization: `Bearer ${token}` },
        params,
      }),
    );
  }

  private write<T>(method: 'POST' | 'PATCH', path: string, body: object | null) {
    return this.auth.authorized((token) =>
      this.http.request<T>(method, path, {
        headers: { Authorization: `Bearer ${token}` },
        body,
      }),
    );
  }
}
