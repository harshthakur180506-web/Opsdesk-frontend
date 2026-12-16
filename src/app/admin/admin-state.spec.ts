import { HttpErrorResponse } from '@angular/common/http';
import { convertToParamMap } from '@angular/router';
import { fieldError, mapFieldErrors } from '../auth/form-feedback';
import {
  employeeForm,
  invitationMessage,
  mapAdminError,
  rolesFor,
  statusError,
} from './admin-forms';
import { departmentQuery, employeeQuery, listParams, updateList } from './list-state';

describe('Admin list URL state', () => {
  it('round-trips employee filters, sorting and page', () => {
    const query = employeeQuery(
      convertToParamMap({
        search: ' Maya ',
        departmentId: 'a232b875-0b8d-409b-b980-34f8f1afcc5e',
        employmentStatus: 'ACTIVE',
        roleCode: 'MANAGER',
        sortBy: 'joiningDate',
        sortOrder: 'ASC',
        page: 3,
        limit: 50,
      }),
    );
    expect(listParams(query)).toEqual({
      search: 'Maya',
      departmentId: 'a232b875-0b8d-409b-b980-34f8f1afcc5e',
      employmentStatus: 'ACTIVE',
      roleCode: 'MANAGER',
      sortBy: 'joiningDate',
      sortOrder: 'ASC',
      page: 3,
      limit: 50,
    });
    expect(employeeQuery(convertToParamMap(listParams(query)))).toEqual(query);
    expect(updateList(query, { page: 4 })).toEqual({ ...query, page: 4 });
    expect(updateList(query, { roleCode: undefined })).toEqual({
      ...query,
      roleCode: undefined,
      page: 1,
    });
  });

  it('restores the inactive filter and clamps oversized pages', () => {
    const query = departmentQuery(
      convertToParamMap({ isActive: 'false', page: '-1', limit: '200', sortBy: 'typo' }),
    );
    expect(listParams(query)).toEqual({
      isActive: false,
      page: 1,
      limit: 100,
      sortBy: 'name',
      sortOrder: 'DESC',
    });
  });
});

describe('Admin forms', () => {
  it.each([
    ['ORG_ADMIN', ['ORG_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE']],
    ['HR_ADMIN', ['MANAGER', 'EMPLOYEE']],
    ['MANAGER', []],
    ['EMPLOYEE', []],
    ['SUPER_ADMIN', []],
    [undefined, []],
  ] as const)('limits role options for %s', (actor, expected) =>
    expect(rolesFor(actor)).toEqual(expected),
  );

  it('maps duplicate email and structured validation onto fields', () => {
    const form = employeeForm();
    expect(
      mapAdminError(
        form,
        new HttpErrorResponse({
          status: 409,
          error: { message: 'A user with this email already exists' },
        }),
        'employee',
      ),
    ).toBe(true);
    expect(fieldError(form.controls.email)).toBe('An account already uses this email address.');
    expect(
      mapFieldErrors(
        form,
        new HttpErrorResponse({
          status: 400,
          error: {
            details: [{ field: 'joiningDate', messages: ['Enter a valid joining date.'] }],
          },
        }),
      ),
    ).toBe(true);
    expect(fieldError(form.controls.joiningDate)).toBe('Enter a valid joining date.');
  });

  it('explains active-report conflicts and distinguishes invitation delivery outcomes', () => {
    expect(
      statusError(
        new HttpErrorResponse({
          status: 409,
          error: { message: 'Reassign active direct reports before changing employment status' },
        }),
      ),
    ).toMatch(/reassign.*active direct reports/i);
    expect(invitationMessage('failed')).toMatch(/email failed/);
    expect(invitationMessage('simulated')).toMatch(/simulated/);
    expect(invitationMessage('accepted')).toMatch(/accepted/);
  });
});
