import { StatusChip, EmptyState, ErrorState, Skeleton, DataTable } from '../shared/ui/components';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatPaginatorModule } from '@angular/material/paginator';
import { AdminApi } from './admin-api';
import type { PaginatedEmployeeReportingResponseDto } from './admin-api.generated';
import { RequestState } from './list-state';

@Component({
  selector: 'app-reporting-list',
  imports: [
    StatusChip,
    EmptyState,
    ErrorState,
    Skeleton,
    DataTable,
    RouterLink,
    MatButtonModule,
    MatPaginatorModule,
  ],
  template: `
    <section>
      <h2>{{ title() }}</h2>
      @if (state.loading()) {
        <app-skeleton kind="table">Loading {{ title().toLowerCase() }}…</app-skeleton>
      }
      @if (state.error()) {
        <app-error-state (retry)="reload()">{{ state.error() }}</app-error-state>
      }
      @if (state.data(); as result) {
        @if (result.data.length) {
          <app-data-table tabindex="0" role="region" [attr.aria-label]="title()">
            <table class="admin-table">
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Name</th>
                  <th scope="col">Job title</th>
                  <th scope="col">Department ID</th>
                  <th scope="col">Employment status</th>
                </tr>
              </thead>
              <tbody>
                @for (person of result.data; track person.id) {
                  <tr>
                    <td data-label="Code">{{ person.employeeCode }}</td>
                    <td data-label="Name">
                      @if (kind() === 'mine') {
                        {{ person.firstName }} {{ person.lastName }}
                      } @else {
                        <a [routerLink]="['/employees', person.id]"
                          >{{ person.firstName }} {{ person.lastName }}</a
                        >
                      }
                    </td>
                    <td data-label="Job title">{{ person.jobTitle || '—' }}</td>
                    <td data-label="Department ID">{{ person.departmentId || '—' }}</td>
                    <td data-label="Employment status">
                      <app-status-chip [status]="person.employmentStatus" />
                    </td>
                  </tr>
                }
              </tbody></table
          ></app-data-table>
        } @else {
          <app-empty-state>{{
            kind() === 'chain' ? 'No reporting managers.' : 'No direct reports.'
          }}</app-empty-state>
        }
        <mat-paginator
          [attr.aria-label]="title() + ' pages'"
          [length]="result.meta.total"
          [pageIndex]="result.meta.page - 1"
          [pageSize]="result.meta.limit"
          [pageSizeOptions]="[10, 20, 50, 100]"
          (page)="page.set({ page: $event.pageIndex + 1, limit: $event.pageSize })"
        />
      }
    </section>
  `,
})
export class ReportingList {
  readonly kind = input.required<'direct' | 'chain' | 'mine'>();
  readonly employeeId = input('');
  private readonly api = inject(AdminApi);
  protected readonly state = new RequestState<PaginatedEmployeeReportingResponseDto>();
  protected readonly page = signal({ page: 1, limit: 20 });
  protected readonly title = computed(() =>
    this.kind() === 'chain' ? 'Reporting chain' : 'Direct reports',
  );

  constructor() {
    effect(() => this.reload());
  }

  protected reload() {
    const page = this.page();
    const id = this.employeeId();
    const kind = this.kind();
    if (kind === 'mine') void this.state.load(() => this.api.myReports(page));
    else if (id)
      void this.state.load(() =>
        kind === 'direct' ? this.api.reports(id, page) : this.api.chain(id, page),
      );
  }
}

@Component({
  imports: [ReportingList],
  template:
    '<section class="admin-panel"><h1>My team</h1><app-reporting-list kind="mine" /></section>',
})
export class MyTeam {}
