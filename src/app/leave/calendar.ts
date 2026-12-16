import { PageHeader, EmptyState, ErrorState, Skeleton } from '../shared/ui/components';
import { Component, computed, resource } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonModule } from '@angular/material/button';
import { LeavePage } from './shared';
import { monthRange } from './dates';
export const weekdays = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
@Component({
  imports: [PageHeader, EmptyState, ErrorState, Skeleton, MatButtonModule, MatTooltipModule],
  template: ` <section class="leave">
    <app-page-header breadcrumb="Time off"><h1>Leave calendar</h1></app-page-header>
    <div class="bar">
      <button mat-button [disabled]="year() === 1 && month() === 1" (click)="move(-1)">
        Previous month
      </button>
      <h2 aria-live="polite">{{ months[month() - 1] }} {{ year() }}</h2>
      <button mat-button [disabled]="year() === 9999 && month() === 12" (click)="move(1)">
        Next month
      </button>
    </div>
    <div class="bar">
      <span class="chip" data-status="PENDING">Pending</span
      ><span class="chip" data-status="APPROVED">Approved</span>
      @if (can('holiday.read')) {
        <span class="chip">Holiday</span>
      }
    </div>
    @if (holidays.error()) {
      <app-error-state (retry)="holidays.reload()"
        >Holidays unavailable. {{ message(holidays.error()) }}</app-error-state
      >
    }
    @if (entries.isLoading() || holidays.isLoading()) {
      <app-skeleton kind="table">Loading calendar…</app-skeleton>
    } @else if (entries.error()) {
      <app-error-state (retry)="entries.reload()">{{ message(entries.error()) }}</app-error-state>
    } @else {
      @if (!entries.value()?.length) {
        <app-empty-state>No leave this month.</app-empty-state>
      }
      <div class="scroll" tabindex="0" role="region" aria-label="Month">
        <div class="month">
          @for (name of names; track name) {
            <strong>{{ name }}</strong>
          }
          @for (cell of cells(); track cell.day) {
            <section [style.grid-column-start]="$first ? range().offset + 1 : null">
              <time [attr.datetime]="cell.day">{{ cell.day.slice(-2) }}</time>
              @for (h of cell.holidays; track h.id) {
                <div class="chip">{{ h.name }}</div>
              }
              @for (e of cell.entries; track $index) {
                <div
                  class="chip"
                  [attr.data-status]="e.status"
                  tabindex="0"
                  [matTooltip]="e.leaveTypeName + ' · ' + e.startDate + ' – ' + e.endDate"
                >
                  {{ e.employeeName }} · {{ e.status }}
                </div>
              }
            </section>
          }
        </div>
      </div>
    }
  </section>`,
})
export class Calendar extends LeavePage {
  names = weekdays;
  months = Array.from({ length: 12 }, (_, i) =>
    new Date(2000, i, 1).toLocaleString('en', { month: 'long' }),
  );
  month = computed(() => this.number('month', new Date().getMonth() + 1, 12));
  range = computed(() => monthRange(this.year(), this.month()));
  entries = resource({
    params: this.range,
    loader: ({ params: { from, to } }) => this.api.calendar({ from, to }),
  });
  holidays = resource({
    params: () => (this.can('holiday.read') ? this.year() : undefined),
    loader: ({ params }) => this.api.holidays(params),
  });
  cells = computed(() =>
    this.range().days.map((day) => ({
      day,
      holidays: this.holidays.hasValue()
        ? this.holidays.value().filter((h) => h.holidayDate === day)
        : [],
      entries: this.entries.hasValue()
        ? this.entries
            .value()
            .filter(
              (e) =>
                ['PENDING', 'APPROVED'].includes(e.status) &&
                e.startDate <= day &&
                day <= e.endDate,
            )
        : [],
    })),
  );
  move(delta: number) {
    const index = this.month() - 1 + delta;
    return this.change({
      year: this.year() + Math.floor(index / 12),
      month: ((index + 12) % 12) + 1,
    });
  }
}
