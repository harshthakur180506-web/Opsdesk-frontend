import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-logo',
  template: `<svg
      width="36"
      height="36"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 36 36"
    >
      <rect width="36" height="36" rx="10" fill="#4338ca" />
      <path d="M18 8a10 10 0 1 0 10 10" stroke="white" stroke-width="5" fill="none" />
      <circle cx="26" cy="10" r="4" fill="#5eead4" /></svg
    ><span>OpsDesk</span>`,
})
export class Logo {}

@Component({
  selector: 'app-avatar',
  template: '{{ initials() }}',
  host: { 'aria-hidden': 'true' },
})
export class Avatar {
  name = input.required<string>();
  initials = computed(() =>
    this.name()
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0))
      .join('')
      .toUpperCase(),
  );
}
@Component({
  selector: 'app-page-header',
  template: `<div>
      <small>{{ breadcrumb() }}</small
      ><ng-content select="h1" />
      <p>{{ description() }}</p>
    </div>
    <ng-content />`,
})
export class PageHeader {
  breadcrumb = input('Workspace');
  description = input('');
}

@Component({
  selector: 'app-section',
  template: `<h2>{{ heading() }}</h2>
    <ng-content />`,
})
export class Section {
  heading = input.required<string>();
}

@Component({
  selector: 'app-stat-card',
  template: `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24">
      <path [attr.d]="icon()" /></svg
    >{{ label() }}<strong>{{ value() }}</strong
    ><ng-content />`,
})
export class StatCard {
  label = input.required<string>();
  value = input.required<string>();
  icon = input.required<string>();
}

const tones: Record<string, string> = {
  ACTIVE: 'success',
  APPROVED: 'success',
  PENDING: 'warning',
  REJECTED: 'danger',
  INVITED: 'info',
  CANCELLED: 'neutral',
  DISABLED: 'neutral',
  TERMINATED: 'danger',
};
@Component({
  selector: 'app-status-chip',
  template: '{{status()}}',
  host: { '[attr.data-tone]': 'tone()', '[attr.data-status]': 'status()' },
})
export class StatusChip {
  status = input.required<string>();
  tone = computed(() => tones[this.status().toUpperCase()] ?? 'neutral');
}

@Component({
  selector: 'app-empty-state',
  template: `<svg aria-hidden="true" viewBox="0 0 80 56" width="80" height="56">
      <ellipse cx="40" cy="48" rx="36" ry="5" fill="var(--tint)" />
      <g stroke="var(--primary)" stroke-width="2" fill="var(--surface)">
        <rect x="21" y="6" width="38" height="39" rx="5" />
        <path d="M30 17h20m-20 7h11M13 31h18l4 6h10l4-6h18v16H13Z" />
      </g>
    </svg>
    <p><ng-content /></p>
    <ng-content select="[action]" />`,
})
export class EmptyState {}

@Component({
  selector: 'app-error-state',
  imports: [MatButtonModule],
  host: { role: 'alert', class: 'error-message' },
  template: `<ng-content /><button type="button" mat-button (click)="retry.emit()">Retry</button>`,
})
export class ErrorState {
  retry = output<void>();
}

@Component({
  selector: 'app-skeleton',
  host: { role: 'status', '[attr.data-kind]': 'kind()' },
  template: `<ng-content />
    <div aria-hidden="true"></div>`,
})
export class Skeleton {
  kind = input<'table' | 'card' | 'form'>('table');
}

@Component({
  selector: 'app-data-table',
  template: '<ng-content/>',
  host: { '[class.compact]': 'compact()' },
})
export class DataTable {
  compact = input(false);
}
