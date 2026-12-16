import { RouterLink } from '@angular/router';
import { Section, StatCard } from '../../shared/ui/components';
import { approvals, granted } from '../../leave/access';
import { Component, computed, inject, isDevMode, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AuthStore } from '../../auth/auth-store';

const permissionActions = [
  ['department.read', 'View departments'],
  ['department.manage', 'Manage departments'],
  ['employee.read', 'View employee records'],
  ['employee.create', 'Invite employees'],
  ['employee.update', 'Update employee records'],
  ['employee.direct-reports.read', 'View your direct reports'],
] as const;

function organisationLabel(value: unknown): string {
  return typeof value === 'string' && value ? value : 'Platform account';
}

@Component({
  imports: [Section, StatCard, RouterLink, MatButtonModule],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly canApprove = computed(() =>
    granted(this.auth.user()?.permissions ?? [], approvals),
  );
  protected readonly week = Array.from({ length: 7 }, (_, index) => {
    const today = new Date();
    const day = new Date(today);
    day.setDate(today.getDate() - ((today.getDay() + 6) % 7) + index);
    return {
      label: day.toLocaleDateString('en', { weekday: 'short' }),
      date: day.getDate(),
      today: day.toDateString() === today.toDateString(),
    };
  });

  protected readonly auth = inject(AuthStore);
  protected readonly development = isDevMode();
  protected readonly organisationLabel = organisationLabel;
  protected readonly retrying = signal(false);
  protected readonly actions = computed(() => {
    const permissions = new Set(this.auth.user()?.permissions ?? []);
    return permissionActions
      .filter(([permission]) => permissions.has(permission))
      .map(([, action]) => action);
  });

  protected async retry(): Promise<void> {
    if (this.retrying()) return;
    this.retrying.set(true);
    try {
      await this.auth.retryProfile();
    } catch {
      // The existing unavailable state stays visible when another attempt fails.
    } finally {
      this.retrying.set(false);
    }
  }
}
