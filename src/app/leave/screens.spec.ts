import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { ApplyForm, Editor } from './dialogs';
import { Balances } from './shared';
import { LeaveApi } from './leave-api';
import { decision } from './requests';
import type { RequestRowDto } from './leave-api.generated';

const type = { id: 'annual', name: 'Annual', code: 'AN', isPaid: true, isActive: true };
const row: RequestRowDto = {
  id: 'request',
  employee: { id: 'a', employeeCode: 'A1', firstName: 'Alex', lastName: 'D' },
  leaveType: type,
  startDate: '2027-04-12',
  endDate: '2027-04-13',
  days: 2,
  balanceYear: 2027,
  status: 'PENDING',
  createdAt: '',
  updatedAt: '',
  startPart: 'FULL',
  endPart: 'FULL',
  reason: null,
  decisionComment: null,
  decidedAt: null,
};
it('shows all balance components and available days', async () => {
  const fixture = TestBed.createComponent(Balances);
  fixture.componentRef.setInput('types', [type]);
  fixture.componentRef.setInput('rows', [
    { id: 'b', leaveTypeId: 'annual', allocated: 10, carriedForward: 2, used: 3, pending: 0.5 },
  ]);
  await fixture.whenStable();
  const card: HTMLElement = fixture.nativeElement.querySelector('article');
  expect(card.textContent).toContain('Annual');
  expect(card.textContent).toContain('8.5 available');
  expect(Array.from(card.querySelectorAll('dd'), (d) => d.textContent)).toEqual([
    '10',
    '2',
    '3',
    '0.5',
  ]);
});
describe('Leave dialogs', () => {
  const api = { policy: vi.fn(), apply: vi.fn(), decide: vi.fn() };
  let dialog: MatDialog;
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: LeaveApi, useValue: api }] });
    dialog = TestBed.inject(MatDialog);
  });
  afterEach(() => dialog.closeAll());
  function set(name: string, value: string) {
    const input = document.querySelector<HTMLInputElement>('[name="' + name + '"]')!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    TestBed.tick();
    return input;
  }
  function open() {
    const ref = dialog.open(ApplyForm, {
      data: [type, { ...type, id: 'disabled', isActive: false }],
    });
    TestBed.tick();
    return ref;
  }
  it('hides inactive types and follows the selected policy for half days', async () => {
    api.policy.mockResolvedValue({ allowHalfDay: true, minNoticeDays: 3 });
    const ref = open();
    expect(document.querySelector('option[value=disabled]')).toBeNull();
    expect(document.querySelector('[name=startPart]')).toBeNull();
    set('leaveTypeId', 'annual');
    await vi.waitFor(() => {
      TestBed.tick();
      expect(document.querySelector('[name=startPart]')).toBeTruthy();
    });
    expect(document.querySelector('[name=endPart]')).toBeTruthy();
    api.policy.mockResolvedValue({ allowHalfDay: false });
    ref.componentInstance.policy.reload();
    await vi.waitFor(() => {
      TestBed.tick();
      expect(ref.componentInstance.policy.value()?.allowHalfDay).toBe(false);
    });
    expect(document.querySelector('[name=startPart]')).toBeNull();
  });
  it('submits date labels unchanged and displays server conflicts', async () => {
    api.policy.mockResolvedValue({ allowHalfDay: false });
    api.apply.mockRejectedValue(
      new HttpErrorResponse({ status: 409, error: { message: 'insufficient leave balance' } }),
    );
    const ref = open();
    set('leaveTypeId', 'annual');
    await vi.waitFor(() => {
      TestBed.tick();
      expect(ref.componentInstance.policy.hasValue()).toBe(true);
    });
    set('startDate', '2027-04-12');
    set('endDate', '2027-04-13');
    await ref.componentInstance.apply(document.querySelector('form')!);
    TestBed.tick();
    expect(api.apply).toHaveBeenCalledWith({
      leaveTypeId: 'annual',
      startDate: '2027-04-12',
      endDate: '2027-04-13',
      startPart: 'FULL',
      endPart: 'FULL',
      reason: '',
    });
    expect(document.querySelector('[role=alert]')?.textContent).toContain(
      'Insufficient leave balance',
    );
  });
  for (const action of ['approve', 'reject'] as const) {
    it(action + ' validates the comment before submitting', async () => {
      const ref = dialog.open(Editor, { data: decision(row, action, TestBed.inject(LeaveApi)) });
      TestBed.tick();
      const form = document.querySelector('form')!;
      const input = set('comment', '');
      expect(input.validity.valid).toBe(action === 'approve');
      if (action === 'reject') {
        for (const invalid of ['', '   ', 'ab']) {
          set('comment', invalid);
          await ref.componentInstance.save(form);
          expect(api.decide).not.toHaveBeenCalled();
        }
        set('comment', 'No cover');
      }
      await ref.componentInstance.save(form);
      expect(api.decide).toHaveBeenCalledWith('request', action, {
        comment: action === 'approve' ? '' : 'No cover',
      });
    });
  }
});
