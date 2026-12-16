import {
  PageHeader,
  StatusChip,
  EmptyState,
  ErrorState,
  Skeleton,
  DataTable,
} from '../shared/ui/components';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import type { PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { AuthStore } from '../auth/auth-store';
import { AdminApi } from './admin-api';
import type { DepartmentQuery } from './admin-api';
import type { DepartmentResponseDto, PaginatedDepartmentsResponseDto } from './admin-api.generated';
import { ConfirmDialog } from './confirm-dialog';
import { DepartmentDialog } from './department-dialog';
import { departmentQuery, requestError, RequestState, updateList, useListUrl } from './list-state';

@Component({
  selector: 'app-departments',
  imports: [
    PageHeader,
    StatusChip,
    EmptyState,
    ErrorState,
    Skeleton,
    DataTable,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatPaginatorModule,
  ],
  templateUrl: './departments.html',
})
export class Departments {
  private readonly api = inject(AdminApi);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthStore);
  private readonly url = useListUrl();
  protected readonly query = computed(() => departmentQuery(this.url.params()));
  protected readonly result = new RequestState<PaginatedDepartmentsResponseDto>();
  protected readonly canManage = computed(() =>
    this.auth.user()?.permissions.includes('department.manage'),
  );
  protected readonly pending = signal(false);
  protected readonly actionError = signal('');
  protected readonly notice = signal('');
  protected readonly filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    active: new FormControl('', { nonNullable: true }),
    sortBy: new FormControl<NonNullable<DepartmentQuery['sortBy']>>('name', { nonNullable: true }),
    sortOrder: new FormControl<DepartmentQuery['sortOrder']>('DESC', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      const query = this.query();
      this.filters.setValue(
        {
          search: query.search ?? '',
          active: query.isActive === undefined ? '' : String(query.isActive),
          sortBy: query.sortBy ?? 'name',
          sortOrder: query.sortOrder,
        },
        { emitEvent: false },
      );
      void this.result.load(() => this.api.departments(query));
    });
  }

  protected applyFilters(): void {
    const { search, active, sortBy, sortOrder } = this.filters.getRawValue();
    void this.url.set(
      updateList(this.query(), {
        search: search.trim(),
        isActive: active === '' ? undefined : active === 'true',
        sortBy,
        sortOrder,
      }),
    );
  }

  protected paginate(event: PageEvent): void {
    void this.url.set(
      updateList(this.query(), { page: event.pageIndex + 1, limit: event.pageSize }),
    );
  }

  protected reload(): void {
    void this.result.load(() => this.api.departments(this.query()));
  }

  protected async edit(department: DepartmentResponseDto | null): Promise<void> {
    const saved = await firstValueFrom(
      this.dialog.open(DepartmentDialog, { data: department, width: '32rem' }).afterClosed(),
    );
    if (saved) {
      this.notice.set(department ? 'Department updated.' : 'Department created.');
      this.reload();
    }
  }

  protected async toggle(department: DepartmentResponseDto): Promise<void> {
    this.actionError.set('');
    this.notice.set('');
    const action = department.isActive ? 'Deactivate' : 'Reactivate';
    const confirmed = await firstValueFrom(
      this.dialog
        .open(ConfirmDialog, {
          data: {
            title: `${action} department?`,
            message: `${action} ${department.name}?`,
            action,
          },
        })
        .afterClosed(),
    );
    if (!confirmed || this.pending()) return;
    this.pending.set(true);
    try {
      await this.api.updateDepartment(department.id, { isActive: !department.isActive });
      this.notice.set(department.isActive ? 'Department deactivated.' : 'Department reactivated.');
      this.reload();
    } catch (error) {
      this.actionError.set(requestError(error));
    } finally {
      this.pending.set(false);
    }
  }
}
