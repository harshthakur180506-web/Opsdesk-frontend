import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, switchMap } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { fieldError } from '../auth/form-feedback';
import { AdminApi } from './admin-api';
import type { EmployeeResponseDto, PaginatedEmployeesResponseDto } from './admin-api.generated';
import { RequestState } from './list-state';

@Component({
  selector: 'app-manager-picker',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <fieldset class="manager-picker">
      <legend>Reporting manager</legend>
      <p role="status">Selected: {{ selection() || 'None' }}</p>
      <button
        mat-button
        type="button"
        [attr.name]="open() ? null : 'reportingManagerId'"
        [attr.aria-describedby]="controlError() ? 'reporting-manager-error' : null"
        [attr.aria-expanded]="open()"
        (click)="open.set(!open())"
      >
        {{ open() ? 'Hide manager search' : 'Search active employees' }}
      </button>
      @if (selectedId()) {
        <button mat-button type="button" (click)="choose(null)">Clear manager</button>
      }
      @if (open()) {
        <mat-form-field appearance="outline"
          ><mat-label>Search for a manager</mat-label
          ><input
            matInput
            name="reportingManagerId"
            [formControl]="search"
            maxlength="100"
            [attr.aria-invalid]="controlError() ? 'true' : null"
            [attr.aria-describedby]="controlError() ? 'reporting-manager-error' : null"
        /></mat-form-field>
        @if (results.loading()) {
          <p role="status">Searching active employees…</p>
        }
        @if (results.error()) {
          <p role="alert">
            {{ results.error() }} <button type="button" mat-button (click)="load()">Retry</button>
          </p>
        }
        @if (results.data()) {
          <ul class="admin-options">
            @for (employee of candidates(); track employee.id) {
              <li>
                <button mat-button type="button" (click)="choose(employee)">
                  {{ employee.firstName }} {{ employee.lastName }} ({{ employee.employeeCode }})
                </button>
              </li>
            } @empty {
              <li>No matching active employees.</li>
            }
          </ul>
          @if ((results.data()?.meta?.totalPages ?? 0) > 1) {
            <p>Refine your search to see more specific results.</p>
          }
        }
      }
      @if (controlError(); as error) {
        <p id="reporting-manager-error" role="alert" tabindex="-1">{{ error }}</p>
      }
    </fieldset>
  `,
})
export class ManagerPicker {
  readonly control = input.required<FormControl<string | null>>();
  readonly excludeId = input<string>();
  readonly currentLabel = input<string>();
  private readonly api = inject(AdminApi);
  protected readonly open = signal(false);
  protected readonly search = new FormControl('', { nonNullable: true });
  private readonly term = toSignal(this.search.valueChanges.pipe(debounceTime(250)), {
    initialValue: '',
  });
  private readonly picked = signal<{ id: string; label: string } | null>(null);
  protected readonly results = new RequestState<PaginatedEmployeesResponseDto>();
  protected readonly candidates = computed(
    () => this.results.data()?.data.filter((employee) => employee.id !== this.excludeId()) ?? [],
  );
  private readonly controlEvent = toSignal(
    toObservable(this.control).pipe(switchMap((control) => control.events)),
  );
  protected readonly selectedId = computed(() => {
    this.controlEvent();
    return this.control().value;
  });
  protected readonly controlError = computed(() => {
    this.controlEvent();
    const control = this.control();
    return control.touched && control.invalid ? fieldError(control) : '';
  });

  constructor() {
    effect(() => {
      if (this.open()) this.load();
    });
  }

  protected selection() {
    const id = this.selectedId();
    const picked = this.picked();
    return id ? (picked?.id === id ? picked.label : this.currentLabel() || id) : '';
  }

  protected load() {
    const search = this.term().trim() || undefined;
    void this.results.load(() =>
      this.api.employees({
        search,
        page: 1,
        limit: 15,
        sortBy: 'firstName',
        sortOrder: 'ASC',
        employmentStatus: 'ACTIVE',
      }),
    );
  }

  protected choose(employee: EmployeeResponseDto | null) {
    this.picked.set(
      employee && {
        id: employee.id,
        label: `${employee.firstName} ${employee.lastName} (${employee.employeeCode})`,
      },
    );
    this.control().setValue(employee?.id ?? null);
    this.control().markAsDirty();
    this.open.set(false);
  }
}
