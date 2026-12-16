import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  provideRouter,
  Router,
  CanActivateFn,
} from '@angular/router';
import { AuthStore } from '../auth/auth-store';
import { routes } from '../app.routes';
import { available, localDay, monthRange } from './dates';
import { message } from './shared';

describe('Calendar labels', () => {
  for (const [minutes, instant, expected] of [
    [330, Date.UTC(2026, 11, 31, 20), '2027-01-01'],
    [-480, Date.UTC(2027, 0, 1, 5), '2026-12-31'],
  ] as const) {
    it('uses local date parts at offset ' + minutes, () => {
      const wall = new Date(instant + minutes * 60_000);
      const date = new Date(instant);
      vi.spyOn(date, 'getFullYear').mockReturnValue(wall.getUTCFullYear());
      vi.spyOn(date, 'getMonth').mockReturnValue(wall.getUTCMonth());
      vi.spyOn(date, 'getDate').mockReturnValue(wall.getUTCDate());
      expect(localDay(date)).toBe(expected);
    });
  }
  it('requests exactly the visible month including leap days', () => {
    const feb = monthRange(2028, 2);
    expect(feb.from).toBe('2028-02-01');
    expect(feb.to).toBe('2028-02-29');
    expect(feb.days.length).toBe(29);
    expect(monthRange(2027, 2).offset).toBe(0);
  });
});
it('deducts pending and used days with decimal precision', () => {
  expect(
    available({
      id: 'b',
      employeeId: 'e',
      leaveTypeId: 't',
      year: 2026,
      allocated: 5.1,
      carriedForward: 1.2,
      used: 2,
      pending: 0.5,
    }),
  ).toBe(3.8);
});
for (const [server, expected] of [
  ['insufficient leave balance', 'Insufficient leave balance'],
  ['no leave balance for this type and year', 'No balance'],
  ['overlapping leave request', 'overlap another'],
  ['no working days in the selected range', 'no working days'],
  ['Leave for this type requires at least 2 days notice', 'Notice period'],
  ['Leave cannot start more than 30 days in the past', 'too far in the past'],
  [
    'Submit separate requests for each calendar year',
    'Submit separate requests for each calendar year',
  ],
  ['approved leave has already started', 'approved leave has already started'],
])
  it('explains ' + server, () =>
    expect(message(new HttpErrorResponse({ status: 409, error: { message: server } }))).toContain(
      expected,
    ),
  );

describe('Leave routes', () => {
  const permissions: string[] = [];
  beforeEach(() => {
    permissions.length = 0;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthStore,
          useValue: { restore: async () => true, user: () => ({ permissions }) },
        },
      ],
    });
  });
  async function allowed(path: string) {
    const guard = routes.find((r) => r.path === path)?.canActivate?.[0] as CanActivateFn;
    const result = await TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url: '/' + path } as RouterStateSnapshot),
    );
    return result === true
      ? true
      : TestBed.inject(Router).serializeUrl(result as ReturnType<Router['createUrlTree']>);
  }
  it('keeps employee pages open and redirects restricted routes', async () => {
    for (const p of ['leave', 'leave/calendar']) expect(await allowed(p)).toBe(true);
    for (const p of ['leave/approvals', 'admin/leave', 'admin/holidays'])
      expect(await allowed(p)).toBe('/');
  });
  for (const [permission, path] of [
    ['leave.approve.team', 'leave/approvals'],
    ['leave.approve.any', 'leave/approvals'],
    ['leave.policy.manage', 'admin/leave'],
    ['organization.settings.manage', 'admin/holidays'],
  ]) {
    it('accepts ' + permission + ' alone', async () => {
      permissions.push(permission);
      expect(await allowed(path)).toBe(true);
    });
  }
});
