import { Component, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AdminApi } from '../admin/admin-api';
import { LeavePage } from './shared';
import type { EmployeeReportingResponseDto, EmployeeListMetaDto } from '../admin/admin-api.generated';

interface EmployeeOptions {
  data: Pick<EmployeeReportingResponseDto, 'id' | 'employeeCode' | 'firstName' | 'lastName'>[];
  meta: EmployeeListMetaDto;
}

@Component({
  selector: 'app-employee-filter',
  imports: [MatButtonModule],
  template: `
    @if (can('employee.read')) {
      <form
        class="bar"
        (submit)="
          $event.preventDefault();
          change({ search: search.value.trim(), employeeId: null, employeePage: null })
        "
      >
        <label
          >Find an employee<input
            required
            maxlength="100"
            type="search"
            #search
            [value]="get('search')"
            placeholder="Name or employee code"
        /></label>
        <button mat-stroked-button>Search</button>
      </form>
    } @else if (!can('employee.direct-reports.read')) {
      <label
        >Employee UUID<input
          #emp
          [value]="get('employeeId')"
          (change)="change({ employeeId: emp.value })"
      /></label>
    }
    @if (results.isLoading()) {
      <p role="status">Loading employees…</p>
    } @else if (results.error()) {
      <p role="alert">
        {{ message(results.error()) }} <button mat-button (click)="results.reload()">Retry</button>
      </p>
    } @else if (results.value(); as result) {
      <div class="bar">
        @for (e of result.data; track e.id) {
          <button
            mat-button
            [attr.aria-pressed]="get('employeeId') === e.id"
            (click)="change({ employeeId: e.id })"
          >
            {{ e.employeeCode }} · {{ e.firstName }} {{ e.lastName }}
          </button>
        } @empty {
          <p>No matching employees.</p>
        }
      </div>
      @if (result.meta.totalPages > 1 || employeePage() > 1) {
        <div class="bar">
          <button
            mat-button
            [disabled]="employeePage() === 1"
            (click)="change({ employeePage: employeePage() - 1 })"
          >
            Previous employees</button
          >Page {{ employeePage() }}
          <button
            mat-button
            [disabled]="employeePage() >= result.meta.totalPages"
            (click)="change({ employeePage: employeePage() + 1 })"
          >
            Next employees
          </button>
        </div>
      }
    }
    @if (get('employeeId')) {
      <div class="bar">
        <strong>Selected employee · {{ label() }}</strong
        ><button
          mat-button
          (click)="change({ employeeId: null, search: null, employeePage: null })"
        >
          Clear employee
        </button>
      </div>
    }
  `,
})
export class EmployeeFilter extends LeavePage {
  admin = inject(AdminApi);
  employeePage = () => this.number('employeePage', 1, 2147483647);
  results = resource({
    params: () => {
      const all = this.can('employee.read');
      if (all && !this.get('search')) return undefined;
      if (!all && !this.can('employee.direct-reports.read')) return undefined;
      return { all, page: this.employeePage(), search: this.get('search') };
    },
    loader: ({ params: { all, page, search } }): Promise<EmployeeOptions> =>
      all
        ? this.admin.employees({ search, page, limit: 10, sortOrder: 'ASC', sortBy: 'firstName' })
        : this.admin.myReports({ page, limit: 10 }),
  });
  label() {
    const id = this.get('employeeId');
    const e = this.results.hasValue()
      ? this.results.value().data.find((row) => row.id === id)
      : undefined;
    return e ? e.employeeCode + ' · ' + e.firstName + ' ' + e.lastName : id;
  }
}
