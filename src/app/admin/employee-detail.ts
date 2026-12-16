import { PageHeader, StatusChip, ErrorState, Skeleton } from '../shared/ui/components';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';
import { AuthStore } from '../auth/auth-store';
import { AdminApi } from './admin-api';
import type { DepartmentResponseDto, EmployeeResponseDto } from './admin-api.generated';
import { invitationMessage, statusError } from './admin-forms';
import type { EmploymentStatus } from './admin-forms';
import { ConfirmDialog } from './confirm-dialog';
import { ManagerEditor } from './manager-editor';
import { ReportingList } from './reporting-list';
import { RequestState, requestError } from './list-state';

@Component({
  imports: [
    PageHeader,
    StatusChip,
    ErrorState,
    Skeleton,
    RouterLink,
    MatButtonModule,
    ReportingList,
    ManagerEditor,
  ],
  templateUrl: './employee-detail.html',
})
export class EmployeeDetail {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthStore);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly id = computed(() => this.params().get('id') ?? '');
  protected readonly state = new RequestState<EmployeeResponseDto>();
  protected readonly manager = new RequestState<EmployeeResponseDto>();
  protected readonly department = new RequestState<DepartmentResponseDto>();
  protected readonly permissions = computed(() => this.auth.user()?.permissions ?? []);
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly notice = signal('');
  protected readonly error = signal('');

  constructor() {
    effect(() => {
      this.editing.set(false);
      this.notice.set('');
      this.error.set('');
      this.reload();
    });
    effect(() => {
      const manager = this.state.data()?.reportingManagerId;
      if (manager) void this.manager.load(() => this.api.employee(manager));
    });
    effect(() => {
      const department = this.state.data()?.departmentId;
      if (department && this.permissions().includes('department.read'))
        void this.department.load(() => this.api.department(department));
    });
  }

  protected reload() {
    const id = this.id();
    void this.state.load(() => this.api.employee(id));
  }

  protected managerSaved() {
    this.editing.set(false);
    this.notice.set('Reporting manager saved.');
    this.reload();
  }

  protected async resend() {
    if (this.busy() || this.state.data()?.accountStatus !== 'INVITED') return;
    const id = this.id();
    this.busy.set(true);
    this.notice.set('');
    this.error.set('');
    try {
      const result = await this.api.resend(id);
      if (id === this.id()) this.notice.set(invitationMessage(result.invitationDelivery));
    } catch (error) {
      if (id === this.id()) this.error.set(requestError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async changeStatus(status: EmploymentStatus) {
    if (this.busy()) return;
    const id = this.id();
    const action =
      status === 'ACTIVE' ? 'Reactivate' : status === 'INACTIVE' ? 'Deactivate' : 'Terminate';
    this.busy.set(true);
    this.notice.set('');
    this.error.set('');
    try {
      const confirmed = await firstValueFrom(
        this.dialog
          .open(ConfirmDialog, {
            data: {
              title: `${action} employee?`,
              action,
              message:
                status === 'ACTIVE'
                  ? 'This will restore account access or return the account to invited status.'
                  : 'This will sign the employee out and prevent them from signing in.',
            },
          })
          .afterClosed(),
      );
      if (!confirmed || id !== this.id()) return;
      const updated = await this.api.updateEmployee(id, { employmentStatus: status });
      if (id === this.id()) {
        this.state.data.set(updated);
        this.notice.set('Employment status updated.');
      }
    } catch (error) {
      if (id === this.id()) this.error.set(statusError(error) ?? requestError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
