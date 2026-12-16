import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthStore } from '../auth/auth-store';
import type * as D from './leave-api.generated';

type Params = Record<string, string | number | boolean | undefined>;
type Query<K extends keyof D.paths> = D.paths[K] extends { get: { query: infer Q } } ? Q : never;
const id = encodeURIComponent;
@Injectable({ providedIn: 'root' })
export class LeaveApi {
  private http = inject(HttpClient);
  private auth = inject(AuthStore);
  private request<T>(path: string, query: Params = {}, method = 'GET', body?: object) {
    const params: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(query))
      if (value !== undefined && value !== '') params[key] = value;
    return this.auth.authorized((token) =>
      this.http.request<T>(method, '/api/v1/' + path, {
        body,
        params,
        headers: { Authorization: 'Bearer ' + token },
      }),
    );
  }
  private async all<T>(path: string, query: Params = {}) {
    const rows: T[] = [];
    for (let page = 1; ; page++) {
      const result = await this.request<{ data: T[]; meta: D.MetaResponseDto }>(path, {
        ...query,
        page,
        limit: 100,
        sortOrder: 'ASC',
      });
      rows.push(...result.data);
      if (page >= result.meta.totalPages) return rows;
    }
  }
  types() {
    return this.all<D.TypeResponseDto>('leave-types');
  }
  policy(type: string) {
    return this.request<D.PolicyResponseDto>('leave-types/' + id(type) + '/policy');
  }
  savePolicy(type: string, body: D.PolicyDto) {
    return this.request<D.PolicyResponseDto>(
      'leave-types/' + id(type) + '/policy',
      {},
      'PUT',
      body,
    );
  }
  createType(body: D.CreateLeaveTypeDto) {
    return this.request<D.TypeResponseDto>('leave-types', {}, 'POST', body);
  }
  changeType(type: string, body: D.UpdateLeaveTypeDto) {
    return this.request<D.TypeResponseDto>('leave-types/' + id(type), {}, 'PATCH', body);
  }
  balances(year: number, employee?: string) {
    return this.all<D.BalanceResponseDto>(
      (employee ? 'employees/' + id(employee) : 'me') + '/leave-balances',
      { year },
    );
  }
  adjust(balance: string, body: D.AdjustmentDto) {
    return this.request<D.BalanceResponseDto>(
      'leave-balances/' + id(balance) + '/adjust',
      {},
      'POST',
      body,
    );
  }
  run(
    kind: 'allocations' | 'accruals' | 'carry-forward',
    year: number,
    month: number,
    allowPending = false,
  ) {
    const body: D.CarryDto | D.AccrualDto | D.AllocationDto =
      kind === 'carry-forward'
        ? { fromYear: year }
        : kind === 'accruals'
          ? { year, month }
          : { year };
    return this.request<D.RunResponseDto>(
      'leave/' + kind + '/run',
      allowPending ? { allowPending } : {},
      'POST',
      body,
    );
  }
  holidays(year: number) {
    return this.all<D.HolidayResponseDto>('holidays', { year });
  }
  saveHoliday(body: D.HolidayDto, key?: string) {
    return this.request<D.HolidayResponseDto>(
      key ? 'holidays/' + id(key) : 'holidays',
      {},
      key ? 'PATCH' : 'POST',
      body,
    );
  }
  deleteHoliday(key: string) {
    return this.request<void>('holidays/' + id(key), {}, 'DELETE');
  }
  settings(body?: D.WorkingDaysDto) {
    return this.request<D.WorkingDaysDto>(
      'organization/settings',
      {},
      body ? 'PATCH' : 'GET',
      body,
    );
  }
  apply(body: D.ApplyLeaveDto) {
    return this.request<D.RequestDetailDto>('me/leave-requests', {}, 'POST', body);
  }
  mine(query: Query<'/api/v1/me/leave-requests'>) {
    return this.request<D.RequestPageDto>('me/leave-requests', query);
  }
  queue(query: Query<'/api/v1/leave-requests'>) {
    return this.request<D.RequestPageDto>('leave-requests', query);
  }
  detail(key: string, team: boolean) {
    return this.request<D.RequestDetailDto>((team ? '' : 'me/') + 'leave-requests/' + id(key));
  }
  decide(key: string, action: 'approve' | 'reject' | 'cancel', body: D.RequiredCommentDto) {
    return this.request<D.RequestDetailDto>(
      (action === 'cancel' ? 'me/' : '') + 'leave-requests/' + id(key) + '/' + action,
      {},
      'POST',
      body,
    );
  }
  calendar(query: Query<'/api/v1/leave/calendar'>) {
    return this.all<D.CalendarEntryDto>('leave/calendar', query);
  }
}
