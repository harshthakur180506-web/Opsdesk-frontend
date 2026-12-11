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
  imports: [MatButtonModule],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard {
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
