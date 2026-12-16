import { PageHeader, Skeleton, EmptyState, ErrorState } from '../shared/ui/components';
import { Component, computed, effect, forwardRef, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { AdminApi } from './admin-api';
import type { EmployeeReportingResponseDto, EmployeeResponseDto } from './admin-api.generated';
import { RequestState, requestError } from './list-state';

type Person = Pick<EmployeeReportingResponseDto, 'id' | 'firstName' | 'lastName' | 'employeeCode'>;

@Component({
  selector: 'app-reporting-node',
  imports: [Skeleton, EmptyState, RouterLink, MatButtonModule, forwardRef(() => ReportingNode)],
  template: `
    <div class="admin-actions">
      <button mat-button type="button" [attr.aria-expanded]="expanded()" (click)="toggle()">
        {{ expanded() ? 'Collapse' : 'Expand' }} {{ person().firstName }} {{ person().lastName }}
      </button>
      <a [routerLink]="['/employees', person().id]">{{ person().employeeCode }}</a>
    </div>
    @if (expanded()) {
      @if (loading()) {
        <app-skeleton kind="card">Loading direct reports…</app-skeleton>
      }
      @if (error()) {
        <p role="alert">
          {{ error() }} <button mat-button type="button" (click)="load()">Retry reports</button>
        </p>
      }
      @if (page() && !children().length) {
        <app-empty-state>No direct reports.</app-empty-state>
      }
      @if (children().length) {
        <ul class="admin-tree">
          @for (child of children(); track child.id) {
            <li><app-reporting-node [person]="child" [ancestors]="path()" /></li>
          }
        </ul>
      }
      @if (!loading() && !error() && hasMore()) {
        <button mat-button type="button" (click)="load()">Load more direct reports</button>
      }
    }
  `,
})
export class ReportingNode {
  readonly person = input.required<Person>();
  readonly ancestors = input<readonly string[]>([]);
  private readonly api = inject(AdminApi);
  protected readonly path = computed(() => [...this.ancestors(), this.person().id]);
  protected readonly expanded = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly children = signal<EmployeeReportingResponseDto[]>([]);
  protected readonly page = signal(0);
  protected readonly hasMore = signal(false);

  protected toggle() {
    this.expanded.update((expanded) => !expanded);
    if (this.expanded() && !this.page()) void this.load();
  }

  protected async load() {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.api.reports(this.person().id, { page: this.page() + 1, limit: 20 });
      this.children.update((current) => {
        const seen = new Set([...this.path(), ...current.map((child) => child.id)]);
        return [...current, ...result.data.filter((child) => !seen.has(child.id))];
      });
      this.page.set(result.meta.page);
      this.hasMore.set(result.meta.page < result.meta.totalPages);
    } catch (error) {
      this.error.set(requestError(error));
    } finally {
      this.loading.set(false);
    }
  }
}

@Component({
  imports: [PageHeader, Skeleton, ErrorState, ReportingNode, RouterLink, MatButtonModule],
  template: `
    <section class="admin-panel">
      <app-page-header breadcrumb="People"><h1>Reporting hierarchy</h1></app-page-header>
      <a mat-button [routerLink]="['/employees', id()]">Back to employee</a>
      @if (state.loading()) {
        <app-skeleton kind="card">Loading employee…</app-skeleton>
      }
      @if (state.error()) {
        <app-error-state (retry)="reload()">{{ state.error() }}</app-error-state>
      }
      @if (state.data(); as root) {
        <app-reporting-node [person]="root" />
      }
    </section>
  `,
})
export class Hierarchy {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(AdminApi);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly id = computed(() => this.params().get('id') ?? '');
  protected readonly state = new RequestState<EmployeeResponseDto>();

  constructor() {
    effect(() => this.reload());
  }

  protected reload() {
    const id = this.id();
    void this.state.load(() => this.api.employee(id));
  }
}
