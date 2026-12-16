import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthStore } from '../auth/auth-store';
import { AdminApi } from './admin-api';
import type { EmployeeResponseDto } from './admin-api.generated';
import { EmployeeForm } from './employee-form';
import { ManagerEditor } from './manager-editor';
import { ReportingNode } from './hierarchy';

const employee: EmployeeResponseDto = {
  id: 'employee-id',
  employeeCode: 'EMP0001',
  firstName: 'Maya',
  lastName: 'Singh',
  email: 'maya@example.test',
  roleCode: 'EMPLOYEE',
  accountStatus: 'INVITED',
  employmentStatus: 'ACTIVE',
  employmentType: 'FULL_TIME',
  joiningDate: '2026-01-13',
  reportingManagerId: null,
  createdAt: '2026-01-13',
  updatedAt: '2026-01-13',
};
const manager = {
  ...employee,
  id: 'manager-id',
  employeeCode: 'EMP0002',
  firstName: 'Jordan',
  lastName: 'Reed',
};
const meta = { page: 1, totalPages: 1, limit: 15, total: 2 };

function button(element: HTMLElement, label: string): HTMLButtonElement {
  const match = Array.from(element.querySelectorAll('button')).find(
    (item) => item.textContent.trim() === label,
  );
  if (!match) throw new Error(`Missing button "${label}"`);
  return match;
}

function fill(element: HTMLElement, values: Record<string, string>) {
  for (const [field, value] of Object.entries(values)) {
    const input = element.querySelector<HTMLInputElement>(`input[name="${field}"]`);
    if (!input) throw new Error(`Missing input "${field}"`);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

describe('Employee form', () => {
  const createEmployee = vi.fn();

  beforeEach(() => {
    createEmployee.mockReset().mockResolvedValue({ ...employee, invitationDelivery: 'accepted' });
    const params = convertToParamMap({});
    TestBed.configureTestingModule({
      imports: [EmployeeForm],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(params), snapshot: { paramMap: params } },
        },
        {
          provide: AdminApi,
          useValue: { createEmployee, departmentOptions: vi.fn().mockResolvedValue([]) },
        },
        {
          provide: AuthStore,
          useValue: {
            user: signal({
              roleCode: 'HR_ADMIN',
              permissions: ['department.read', 'employee.read'],
            }),
          },
        },
      ],
    });
  });

  it('exposes assignable roles, validates required fields, and submits the invitation', async () => {
    const fixture = TestBed.createComponent(EmployeeForm);
    const element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    expect(
      Array.from(element.querySelectorAll('select[name="roleCode"] option'), (option) =>
        option.textContent.trim(),
      ),
    ).toEqual(['MANAGER', 'EMPLOYEE']);
    button(element, 'Create employee').click();
    await fixture.whenStable();
    expect(createEmployee).not.toHaveBeenCalled();
    expect(element.textContent).toContain('This field is required.');
    fill(element, {
      firstName: 'Maya',
      lastName: 'Singh',
      email: 'maya@example.test',
      joiningDate: '2026-01-13',
    });
    button(element, 'Create employee').click();
    await fixture.whenStable();
    expect(createEmployee).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        firstName: 'Maya',
        lastName: 'Singh',
        email: 'maya@example.test',
        joiningDate: '2026-01-13',
        roleCode: 'EMPLOYEE',
      }),
    );
    expect(element.textContent).toContain('Invitation email accepted by the mail relay.');
  });

  it('shows duplicate-email errors on the email field', async () => {
    createEmployee.mockRejectedValue(
      new HttpErrorResponse({
        status: 409,
        error: { message: 'A user with this email already exists' },
      }),
    );
    const fixture = TestBed.createComponent(EmployeeForm);
    const element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fill(element, {
      firstName: 'Maya',
      lastName: 'Singh',
      email: 'maya@example.test',
      joiningDate: '2026-01-13',
    });
    button(element, 'Create employee').click();
    await fixture.whenStable();
    expect(element.querySelector('mat-error')?.textContent).toContain(
      'An account already uses this email address.',
    );
  });
});

describe('Manager editor', () => {
  const employees = vi.fn();
  const updateEmployee = vi.fn();
  beforeEach(() => {
    employees.mockReset().mockResolvedValue({ data: [employee, manager], meta });
    updateEmployee.mockReset().mockResolvedValue(employee);
    TestBed.configureTestingModule({
      imports: [ManagerEditor],
      providers: [{ provide: AdminApi, useValue: { employees, updateEmployee } }],
    });
  });

  it('searches active employees, excludes the edited employee and saves the selected manager', async () => {
    const fixture = TestBed.createComponent(ManagerEditor);
    const element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('employee', employee);
    await fixture.whenStable();
    expect(employees).not.toHaveBeenCalled();
    button(element, 'Search active employees').click();
    await fixture.whenStable();
    expect(employees).toHaveBeenCalledWith(
      expect.objectContaining({ employmentStatus: 'ACTIVE', page: 1 }),
    );
    expect(element.textContent).not.toContain('Maya Singh');
    button(element, 'Jordan Reed (EMP0002)').click();
    await fixture.whenStable();
    button(element, 'Save manager').click();
    await fixture.whenStable();
    expect(updateEmployee).toHaveBeenCalledExactlyOnceWith(employee.id, {
      reportingManagerId: manager.id,
    });
  });

  it('shows circular assignment errors and can clear the current manager', async () => {
    updateEmployee.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 409,
        error: { message: 'Reporting hierarchy would contain a cycle' },
      }),
    );
    const fixture = TestBed.createComponent(ManagerEditor);
    const element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('employee', { ...employee, reportingManagerId: manager.id });
    await fixture.whenStable();
    button(element, 'Save manager').click();
    await fixture.whenStable();
    expect(element.textContent).toContain(
      'This assignment would create a circular reporting line.',
    );
    button(element, 'Clear manager').click();
    await fixture.whenStable();
    button(element, 'Save manager').click();
    await fixture.whenStable();
    expect(updateEmployee).toHaveBeenLastCalledWith(employee.id, { reportingManagerId: null });
  });
});

describe('Reporting hierarchy', () => {
  it('requests just the expanded node and prevents re-expanding an ancestor as a child', async () => {
    const reports = vi.fn().mockResolvedValue({ data: [employee, manager], meta });
    TestBed.configureTestingModule({
      imports: [ReportingNode],
      providers: [provideRouter([]), { provide: AdminApi, useValue: { reports } }],
    });
    const fixture = TestBed.createComponent(ReportingNode);
    const element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('person', employee);
    await fixture.whenStable();
    expect(reports).not.toHaveBeenCalled();
    button(element, 'Expand Maya Singh').click();
    await fixture.whenStable();
    expect(reports).toHaveBeenCalledExactlyOnceWith(employee.id, { page: 1, limit: 20 });
    expect(element.textContent).toContain('Expand Jordan Reed');
    expect(element.querySelectorAll('app-reporting-node')).toHaveLength(1);
  });
});
