import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { AuthStore } from '../auth/auth-store';
import { LeaveApi } from './leave-api';
import { Management } from './management';
import { Editor } from './dialogs';

describe('Leave API', () => {
  let http: HttpTestingController;
  let api: LeaveApi;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthStore,
          useValue: {
            authorized: (fn: (token: string) => Observable<unknown>) => firstValueFrom(fn('test')),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(LeaveApi);
  });
  afterEach(() => http.verify());
  it('loads each page within the same calendar range', async () => {
    const result = api.calendar({ from: '2027-01-01', to: '2027-01-31' });
    for (const page of [1, 2]) {
      const req = http.expectOne((r) => r.url === '/api/v1/leave/calendar');
      expect(req.request.params.get('from')).toBe('2027-01-01');
      expect(req.request.params.get('to')).toBe('2027-01-31');
      expect(req.request.params.get('page')).toBe(String(page));
      req.flush({ data: [{ employeeName: 'Employee ' + page }], meta: { totalPages: 2 } });
      await Promise.resolve();
    }
    expect((await result).map((e) => e.employeeName)).toEqual(['Employee 1', 'Employee 2']);
  });
  it('sends fromYear in the body and only explicit overrides in the query', async () => {
    for (const override of [false, true]) {
      const result = api.run('carry-forward', 2027, 1, override);
      const req = http.expectOne((r) => r.url === '/api/v1/leave/carry-forward/run');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ fromYear: 2027 });
      expect(req.request.params.get('allowPending')).toBe(override ? 'true' : null);
      req.flush({ created: 3, skipped: 1 });
      expect(await result).toEqual({ created: 3, skipped: 1 });
    }
  });
});
it('requires a pending conflict and a second confirmation before overriding', async () => {
  const run = vi
    .fn()
    .mockRejectedValueOnce(new HttpErrorResponse({ status: 409, error: { pendingCount: 4 } }))
    .mockResolvedValue({ created: 2, skipped: 1 });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      { provide: AuthStore, useValue: { user: () => ({ permissions: ['leave.allocation.run'] }) } },
      { provide: LeaveApi, useValue: { run } },
    ],
  });
  const fixture = TestBed.createComponent(Management);
  fixture.detectChanges();
  const page = fixture.componentInstance;
  await page.run('carry-forward', true);
  expect(page.dialog.openDialogs.length).toBe(0);
  for (const override of [false, true]) {
    const finished = page.run('carry-forward', override);
    TestBed.tick();
    const editor = page.dialog.openDialogs[0].componentInstance as Editor;
    if (override) expect(editor.data.description).toContain('not restore carried days');
    expect(run).toHaveBeenCalledTimes(override ? 1 : 0);
    await editor.save(document.querySelector('.leave-form') as HTMLFormElement);
    await finished;
    expect(run).toHaveBeenLastCalledWith('carry-forward', page.year(), page.month(), override);
    if (!override) expect(page.pending()?.count).toBe(4);
  }
  expect(page.pending()).toBeNull();
  expect(page.notice()).toContain('Created 2 · Skipped 1');
});
