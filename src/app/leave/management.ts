import { PageHeader, EmptyState, ErrorState, Skeleton } from '../shared/ui/components';
import { Component, computed, resource, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { HttpErrorResponse } from '@angular/common/http';
import { EmployeeFilter } from './employee-filter';
import { readApiError } from '../auth/form-feedback';
import { tabs } from './access';
import { LeavePage, Balances } from './shared';
import { edit } from './dialogs';
import type { TypeResponseDto, BalanceResponseDto, CarryConflictDto } from './leave-api.generated';

@Component({
  imports: [
    PageHeader,
    EmptyState,
    ErrorState,
    Skeleton,
    MatButtonModule,
    Balances,
    EmployeeFilter,
  ],
  templateUrl: './management.html',
})
export class Management extends LeavePage {
  employee = viewChild(EmployeeFilter);
  tabs = computed(() => tabs.filter((t) => this.can(t.permission)));
  tab = computed(() => (this.tabs().find((t) => t.key === this.get('tab')) ?? this.tabs()[0])?.key);
  types = resource({
    params: () => (this.tab() && this.tab() !== 'runs' ? true : undefined),
    loader: () => this.api.types(),
  });

  balances = resource({
    params: () =>
      this.tab() === 'balances' && this.can('leave.balance.read.any') && this.get('employeeId')
        ? { year: this.year(), id: this.get('employeeId') }
        : undefined,
    loader: ({ params }) => this.api.balances(params.year, params.id),
  });
  policy = resource({
    params: () => (this.tab() === 'policy' && this.get('type')) || undefined,
    loader: async ({ params }) => {
      try {
        return await this.api.policy(params);
      } catch (e) {
        if (readApiError(e).status === 404) return null;
        throw e;
      }
    },
  });
  async type(t?: TypeResponseDto) {
    if (
      await edit(this.dialog, {
        title: t ? 'Edit ' + t.code : 'New leave type',
        action: 'Save',
        fields: [
          ...(t
            ? []
            : [
                {
                  key: 'code',
                  label:
                    'Code (2–20 uppercase letters, digits or underscores, starting with a letter)',
                  pattern: '[A-Z][A-Z0-9_]{1,19}',
                  max: 20,
                },
              ]),
          { key: 'name', label: 'Name', value: t?.name, max: 200 },
          { key: 'isPaid', label: 'Paid', kind: 'checkbox', value: t?.isPaid ?? true },
        ],
        save: (v) => {
          const body = { name: v.text('name'), isPaid: v.checked('isPaid') };
          return t
            ? this.api.changeType(t.id, body)
            : this.api.createType({ ...body, code: v.text('code'), isActive: true });
        },
      })
    ) {
      this.types.reload();
      this.notice.set('Leave type saved.');
    }
  }
  async toggle(t: TypeResponseDto) {
    const verb = t.isActive ? 'Deactivate' : 'Reactivate';
    if (
      await edit(this.dialog, {
        title: verb + ' ' + t.name + '?',
        action: verb,
        fields: [],
        save: () => this.api.changeType(t.id, { isActive: !t.isActive }),
      })
    ) {
      this.types.reload();
      this.notice.set('Leave type updated.');
    }
  }
  async editPolicy() {
    const id = this.get('type'),
      p = this.policy.value();
    if (
      await edit(this.dialog, {
        title: p ? 'Edit policy' : 'Create policy',
        action: 'Save policy',
        fields: [
          {
            key: 'annualAllocation',
            label: 'Annual allocation',
            kind: 'number',
            value: p?.annualAllocation,
            min: 0,
            max: 999.99,
            step: 0.01,
          },
          {
            key: 'accrualMode',
            label: 'Accrual mode',
            kind: 'select',
            value: p?.accrualMode,
            choices: ['ANNUAL_UPFRONT', 'MONTHLY'],
          },
          {
            key: 'carryForwardCap',
            label: 'Carry-forward cap',
            kind: 'number',
            value: p?.carryForwardCap ?? 0,
            min: 0,
            max: 999.99,
            step: 0.01,
          },
          {
            key: 'allowHalfDay',
            label: 'Allow half days',
            kind: 'checkbox',
            value: p?.allowHalfDay,
          },
          {
            key: 'maxConsecutiveDays',
            label: 'Maximum consecutive days (blank for unlimited)',
            kind: 'number',
            value: p?.maxConsecutiveDays,
            optional: true,
            min: 1,
            max: 2147483647,
          },
          {
            key: 'minNoticeDays',
            label: 'Minimum notice days',
            kind: 'number',
            value: p?.minNoticeDays ?? 0,
            min: 0,
            max: 2147483647,
          },
          {
            key: 'requiresApproval',
            label: 'Requires approval',
            kind: 'checkbox',
            value: p?.requiresApproval ?? true,
          },
        ],
        save: (v) =>
          this.api.savePolicy(id, {
            annualAllocation: v.number('annualAllocation'),
            accrualMode: v.text('accrualMode') === 'MONTHLY' ? 'MONTHLY' : 'ANNUAL_UPFRONT',
            carryForwardCap: v.number('carryForwardCap'),
            allowHalfDay: v.checked('allowHalfDay'),
            maxConsecutiveDays: v.number('maxConsecutiveDays') || null,
            minNoticeDays: v.number('minNoticeDays'),
            requiresApproval: v.checked('requiresApproval'),
          }),
      })
    ) {
      this.policy.reload();
      this.notice.set('Policy saved.');
    }
  }
  async adjust(b: BalanceResponseDto) {
    const name = this.types.value()?.find((t) => t.id === b.leaveTypeId)?.name;
    if (
      await edit(this.dialog, {
        title: 'Adjust ' + (name ?? 'balance') + ' · ' + b.year,
        description: this.employee()?.label() ?? b.employeeId,
        action: 'Adjust balance',
        fields: [
          {
            key: 'delta',
            label: 'Change in days (positive or negative)',
            kind: 'number',
            min: -999.99,
            max: 999.99,
            step: 0.01,
            nonzero: true,
          },
          { key: 'reason', label: 'Reason (5–200 characters)', kind: 'textarea', min: 5, max: 200 },
        ],
        save: (v) => this.api.adjust(b.id, { delta: v.number('delta'), reason: v.text('reason') }),
      })
    ) {
      this.balances.reload();
      this.notice.set('Balance adjusted.');
    }
  }
  pending = signal<{ year: number; count: number } | null>(null);
  month = () => this.number('month', new Date().getMonth() + 1, 12);
  async run(kind: 'allocations' | 'accruals' | 'carry-forward', override = false) {
    const year = this.year(),
      month = this.month();
    if (
      !this.can('leave.allocation.run') ||
      (override && (kind !== 'carry-forward' || this.pending()?.year !== year))
    )
      return;
    const period =
      kind === 'accruals'
        ? year + ' / ' + month
        : kind === 'carry-forward'
          ? year + ' to ' + (year + 1)
          : String(year);
    const warning = override
      ? 'Warning! Excludes pending days. Later rejection will not restore carried days automatically. HR must adjust the destination balance manually. '
      : '';
    this.notice.set('');
    await edit(this.dialog, {
      title: 'Run ' + kind + ' · ' + period + '?',
      description: warning + 'Safe to repeat. Existing entries will be skipped.',
      action: override ? 'Exclude pending days and proceed' : 'Confirm run',
      fields: [],
      save: async () => {
        try {
          const result = await this.api.run(kind, year, month, override);
          this.pending.set(null);
          this.notice.set(
            kind + ' · ' + period + ' · Created ' + result.created + ' · Skipped ' + result.skipped,
          );
        } catch (e) {
          const conflict: Partial<CarryConflictDto> = e instanceof HttpErrorResponse ? e.error : {};
          if (
            kind === 'carry-forward' &&
            readApiError(e).status === 409 &&
            typeof conflict?.pendingCount === 'number'
          ) {
            this.pending.set({ year, count: conflict.pendingCount });
            return;
          }
          throw e;
        }
      },
    });
  }
}
