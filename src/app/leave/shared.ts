import { EmptyState } from '../shared/ui/components';
import { inject, signal, computed, Component, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { readApiError } from '../auth/form-feedback';
import { AuthStore } from '../auth/auth-store';
import { LeaveApi } from './leave-api';
import { available } from './dates';
import type { BalanceResponseDto, TypeResponseDto } from './leave-api.generated';

export function message(error: unknown) {
  const m = readApiError(error).message;
  if (!m) return 'Unable to complete the request. Please try again.';
  if (/insufficient.*balance/i.test(m))
    return 'Insufficient leave balance. Choose a shorter period.';
  if (/no leave balance/i.test(m)) return 'No balance for this leave type and year. Contact HR.';
  if (/overlap/i.test(m)) return 'These dates overlap another leave request.';
  if (/no working days/i.test(m)) return 'There are no working days in this range.';
  if (/calendar year/i.test(m)) return 'Submit separate requests for each calendar year';
  if (/notice/i.test(m)) return 'Notice period not met. ' + m;
  if (/in the past/i.test(m)) return 'Start date is too far in the past. ' + m;
  return m;
}
export class LeavePage {
  api = inject(LeaveApi);
  auth = inject(AuthStore);
  dialog = inject(MatDialog);
  route = inject(ActivatedRoute);
  router = inject(Router);
  query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  get = (name: string) => this.query().get(name) ?? '';
  year = computed(() => this.number('year', new Date().getFullYear(), 9999));
  page = computed(() => this.number('page', 1, 2147483647));
  number(key: string, fallback: number, max: number) {
    const value = Number(this.get(key));
    return Number.isInteger(value) && value > 0 && value <= max ? value : fallback;
  }
  notice = signal('');
  message = message;
  can = (permission: string) => this.auth.user()?.permissions.includes(permission) ?? false;
  change(values: Record<string, string | number | null>, reset = false) {
    return this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: null, ...values },
      queryParamsHandling: reset ? 'replace' : 'merge',
    });
  }
  filter(form: HTMLFormElement) {
    const values: Record<string, string | null> = {};
    new FormData(form).forEach((v, k) => (values[k] = String(v).trim() || null));
    return this.change(values);
  }
}
@Component({
  selector: 'app-balances',
  imports: [EmptyState, MatButtonModule],
  template: ` <div class="balances">
    @for (b of rows(); track b.id) {
      <article>
        <h3>{{ name(b.leaveTypeId) }}</h3>
        <strong>{{ available(b) }} available</strong>
        <progress
          [attr.aria-label]="name(b.leaveTypeId) + ' remaining'"
          [value]="available(b)"
          [max]="b.allocated + b.carriedForward || 1"
        ></progress>
        <dl>
          @for (item of metrics; track item.key) {
            <dt>{{ item.label }}</dt>
            <dd>{{ b[item.key] }}</dd>
          }
        </dl>
        @if (adjustable()) {
          <button mat-button (click)="adjust.emit(b)">Adjust</button>
        }
      </article>
    } @empty {
      <app-empty-state>No balances for this year.</app-empty-state>
    }
  </div>`,
})
export class Balances {
  rows = input.required<BalanceResponseDto[]>();
  types = input.required<TypeResponseDto[]>();
  adjustable = input(false);
  adjust = output<BalanceResponseDto>();
  available = available;
  name(id: string) {
    return this.types().find((t) => t.id === id)?.name ?? id;
  }
  metrics = [
    { key: 'allocated', label: 'Allocated' },
    { key: 'carriedForward', label: 'Carried forward' },
    { key: 'used', label: 'Used' },
    { key: 'pending', label: 'Pending' },
  ] as const;
}
