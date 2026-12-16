import { inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import type { ParamMap } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import type { DepartmentQuery, EmployeeQuery } from './admin-api';
import { readApiError } from '../auth/form-feedback';

export const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'] as const;
export const EMPLOYMENT_STATUSES = ['ACTIVE', 'INACTIVE', 'TERMINATED'] as const;
export const EMPLOYEE_ROLES = ['ORG_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE'] as const;

function member<T extends string>(value: string | null, values: readonly T[]): T | undefined {
  return values.find((item) => item === value);
}

function positiveInt(value: string | null, fallback: number): number {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : fallback;
}

function pagination(params: ParamMap) {
  return {
    page: positiveInt(params.get('page'), 1),
    limit: Math.min(100, positiveInt(params.get('limit'), 20)),
    sortOrder: member(params.get('sortOrder'), ['ASC', 'DESC'] as const) ?? 'DESC',
    search: params.get('search')?.trim().slice(0, 100) || undefined,
  };
}

export function departmentQuery(params: ParamMap): DepartmentQuery {
  const active = params.get('isActive');
  return {
    ...pagination(params),
    isActive: active === 'true' ? true : active === 'false' ? false : undefined,
    sortBy: member(params.get('sortBy'), ['name', 'createdAt'] as const) ?? 'name',
  };
}

export function employeeQuery(params: ParamMap): EmployeeQuery {
  const departmentId = params.get('departmentId') ?? '';
  return {
    ...pagination(params),
    departmentId: /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(departmentId)
      ? departmentId
      : undefined,
    employmentStatus: member(params.get('employmentStatus'), EMPLOYMENT_STATUSES),
    roleCode: member(params.get('roleCode'), EMPLOYEE_ROLES),
    sortBy:
      member(params.get('sortBy'), [
        'employeeCode',
        'firstName',
        'joiningDate',
        'createdAt',
      ] as const) ?? 'createdAt',
  };
}

export function listParams(
  query: DepartmentQuery | EmployeeQuery,
): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params[key] = value;
  }
  return params;
}

export function updateList<Q extends DepartmentQuery | EmployeeQuery>(
  query: Q,
  change: Partial<Q>,
): Q {
  return { ...query, page: 1, ...change };
}

export function useListUrl() {
  const route = inject(ActivatedRoute);
  const router = inject(Router);
  return {
    params: toSignal(route.queryParamMap, { initialValue: route.snapshot.queryParamMap }),
    set: (query: DepartmentQuery | EmployeeQuery) =>
      router.navigate([], { relativeTo: route, queryParams: listParams(query) }),
  };
}

export function requestError(error: unknown): string {
  const { status, message } = readApiError(error);
  if (status === 404) return 'This record could not be found.';
  if (status === 403) return 'You do not have permission for this action.';
  if (status === 401) return 'Your session expired. Sign in again.';
  return status >= 400 && status < 500 && message
    ? message
    : 'Could not complete the request. Try again.';
}

export class RequestState<T> {
  readonly data = signal<T | null>(null);
  readonly error = signal('');
  readonly loading = signal(false);
  private revision = 0;

  async load(request: () => Promise<T>): Promise<void> {
    const revision = ++this.revision;
    this.loading.set(true);
    this.error.set('');
    this.data.set(null);
    try {
      const data = await request();
      if (revision === this.revision) this.data.set(data);
    } catch (error) {
      if (revision === this.revision) this.error.set(requestError(error));
    } finally {
      if (revision === this.revision) this.loading.set(false);
    }
  }
}
