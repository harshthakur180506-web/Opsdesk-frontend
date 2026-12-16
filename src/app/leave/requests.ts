import {
  PageHeader,
  StatusChip,
  EmptyState,
  ErrorState,
  Skeleton,
  DataTable,
} from '../shared/ui/components';
import { Component, resource, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { EmployeeFilter } from './employee-filter';
import { LeaveApi } from './leave-api';
import { LeavePage, Balances, message } from './shared';
import { ApplyForm, edit, EditorData } from './dialogs';
import { localDay } from './dates';
import type { RequestRowDto } from './leave-api.generated';
import { readApiError } from '../auth/form-feedback';

type Action = 'cancel' | 'approve' | 'reject';
export function decision(row: RequestRowDto, action: Action, api: LeaveApi): EditorData {
  const label = { cancel: 'Cancel', approve: 'Approve', reject: 'Reject' }[action];
  const required = action === 'reject';
  return {
    title: label + ' request?',
    description:
      row.employee.firstName +
      ' ' +
      row.employee.lastName +
      ' · ' +
      row.leaveType.name +
      ' · ' +
      row.startDate +
      ' – ' +
      row.endDate,
    action: label + ' request',
    stale: true,
    fields: [
      {
        key: 'comment',
        label: required ? 'Comment (3–500 characters)' : 'Comment (optional, up to 500 characters)',
        kind: 'textarea',
        optional: !required,
        min: required ? 3 : 0,
        max: 500,
      },
    ],
    save: (v) => api.decide(row.id, action, { comment: v.text('comment') }),
  };
}
@Component({
  imports: [DatePipe, MatDialogModule, MatButtonModule],
  template: ` <h2 mat-dialog-title>Request details</h2>
    <mat-dialog-content>
      @if (detail.isLoading()) {
        <p role="status">Loading request…</p>
      } @else if (detail.error()) {
        <p role="alert">{{ message(detail.error()) }}</p>
        <button mat-button (click)="detail.reload()">Retry</button>
      } @else if (detail.value(); as r) {
        <h3>
          {{ r.employee.firstName }} {{ r.employee.lastName }} · {{ r.employee.employeeCode }}
        </h3>
        <p>{{ r.leaveType.name }} · {{ r.days }} days · {{ r.status }}</p>
        <p>{{ r.startDate }} ({{ r.startPart }}) – {{ r.endDate }} ({{ r.endPart }})</p>
        <p>{{ r.reason || 'No reason provided.' }}</p>
        <h3>History</h3>
        <ol>
          @for (e of r.events; track $index) {
            <li>
              <strong>{{ e.eventType }}</strong> · {{ e.actorName || 'System' }}<br />{{
                e.createdAt | date: 'medium'
              }}
              <p>{{ e.comment }}</p>
            </li>
          } @empty {
            <li>No events yet.</li>
          }
        </ol>
      }
    </mat-dialog-content>
    <mat-dialog-actions
      ><button mat-button mat-dialog-close>Close</button>
      @if (detail.hasValue()) {
        @let r = detail.value();
        @if (data.team && r.status === 'PENDING') {
          <button mat-button mat-dialog-close="reject">Reject</button
          ><button mat-flat-button mat-dialog-close="approve">Approve</button>
        } @else if (
          !data.team && (r.status === 'PENDING' || (r.status === 'APPROVED' && r.startDate > today))
        ) {
          <button mat-button mat-dialog-close="cancel">Cancel request</button>
        }
      }
    </mat-dialog-actions>`,
})
export class Detail {
  data = inject<{ id: string; team: boolean }>(MAT_DIALOG_DATA);
  ref = inject(MatDialogRef);
  api = inject(LeaveApi);
  today = localDay();
  message = message;
  detail = resource({
    loader: async () => {
      try {
        return await this.api.detail(this.data.id, this.data.team);
      } catch (e) {
        if ([404, 409].includes(readApiError(e).status)) this.ref.close({ notice: message(e) });
        throw e;
      }
    },
  });
}
@Component({
  imports: [
    PageHeader,
    StatusChip,
    EmptyState,
    ErrorState,
    Skeleton,
    DataTable,
    MatButtonModule,
    Balances,
    DatePipe,
    EmployeeFilter,
  ],
  templateUrl: './requests.html',
})
export class Requests extends LeavePage {
  team = this.route.snapshot.data['team'] === true;
  statuses = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
  status = () =>
    this.statuses.find((s) => s === this.get('status')) ??
    (this.team && !this.query().has('status') ? 'PENDING' : undefined);
  types = resource({ loader: () => this.api.types() });
  balances = resource({
    params: () => (this.team ? undefined : this.year()),
    loader: ({ params }) => this.api.balances(params),
  });
  list = resource({
    params: () => ({
      page: this.page(),
      limit: 10,
      status: this.status(),
      year: this.year(),
      employeeId: this.get('employeeId'),
      leaveTypeId: this.get('leaveTypeId'),
      from: this.get('from'),
      to: this.get('to'),
    }),
    loader: ({ params: { year, employeeId, leaveTypeId, from, to, ...common } }) =>
      this.team
        ? this.api.queue({ ...common, employeeId, leaveTypeId, from, to })
        : this.api.mine({ ...common, year }),
  });
  active = () => (this.types.hasValue() ? this.types.value().filter((t) => t.isActive) : []);
  refresh() {
    this.list.reload();
    if (!this.team) this.balances.reload();
  }
  async apply() {
    const result = await firstValueFrom(
      this.dialog
        .open(ApplyForm, { data: this.active(), width: '480px', maxWidth: '96vw' })
        .afterClosed(),
    );
    if (result) {
      this.notice.set('Request submitted.');
      this.refresh();
    }
  }
  async details(row: RequestRowDto) {
    const action = await firstValueFrom(
      this.dialog
        .open<Detail, unknown, Action | { notice: string }>(Detail, {
          data: { id: row.id, team: this.team },
          width: '480px',
          maxWidth: '100vw',
          height: '100dvh',
          maxHeight: '100dvh',
          position: { right: '0', top: '0' },
        })
        .afterClosed(),
    );
    if (!action) return;
    if (typeof action === 'string') await this.act(row, action);
    else {
      this.notice.set(action.notice);
      this.refresh();
    }
  }
  async act(row: RequestRowDto, action: Action) {
    const result = await edit(this.dialog, decision(row, action, this.api));
    if (result) {
      this.notice.set(result.notice ?? 'Request updated.');
      this.refresh();
    }
  }
}
