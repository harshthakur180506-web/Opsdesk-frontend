import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormFeedback, fieldError } from '../auth/form-feedback';
import { AdminApi } from './admin-api';
import { mapAdminError } from './admin-forms';
import type { DepartmentResponseDto } from './admin-api.generated';

@Component({
  selector: 'app-department-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ department ? 'Edit department' : 'Create department' }}</h2>
    <form
      #element
      [formGroup]="form"
      (ngSubmit)="save(element)"
      novalidate
      [attr.aria-busy]="feedback.busy()"
    >
      <mat-dialog-content class="auth-form">
        <mat-form-field appearance="outline">
          <mat-label>Name</mat-label>
          <input matInput name="name" formControlName="name" maxlength="100" required />
          <mat-error>{{ fieldError(form.controls.name) }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Description (optional)</mat-label>
          <textarea
            matInput
            name="description"
            formControlName="description"
            rows="4"
            [maxlength]="descriptionLimit"
          ></textarea>
          <mat-hint>Up to {{ descriptionLimit }} characters</mat-hint>
          <mat-error>{{ fieldError(form.controls.description) }}</mat-error>
        </mat-form-field>
        @if (feedback.message()) {
          <p role="alert" class="error-message" tabindex="-1">{{ feedback.message() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button mat-dialog-close type="button" [disabled]="feedback.busy()">
          Cancel
        </button>
        <button mat-flat-button type="submit" [disabled]="feedback.busy()">
          {{ feedback.busy() ? 'Saving…' : 'Save department' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class DepartmentDialog {
  protected readonly department = inject<DepartmentResponseDto | null>(MAT_DIALOG_DATA);
  protected readonly descriptionLimit = this.department ? 500 : 255;
  protected readonly form = new FormGroup({
    name: new FormControl(this.department?.name ?? '', {
      nonNullable: true,
      validators: [
        (control) =>
          typeof control.value === 'string' && control.value.trim().length >= 2
            ? null
            : { minlength: true },
        Validators.maxLength(100),
      ],
    }),
    description: new FormControl(this.department?.description ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(this.descriptionLimit)],
    }),
  });
  protected readonly feedback = new FormFeedback();
  protected readonly fieldError = fieldError;
  private readonly api = inject(AdminApi);
  private readonly dialog =
    inject<MatDialogRef<DepartmentDialog, DepartmentResponseDto>>(MatDialogRef);

  protected async save(element: HTMLFormElement): Promise<void> {
    if (!this.feedback.begin(this.form, element)) return;
    this.dialog.disableClose = true;
    try {
      const { name, description } = this.form.getRawValue();
      const response = this.department
        ? await this.api.updateDepartment(this.department.id, {
            name: name.trim(),
            description: description.trim() || null,
          })
        : await this.api.createDepartment({
            name: name.trim(),
            description: description.trim() || undefined,
          });
      this.dialog.close(response);
    } catch (error) {
      mapAdminError(this.form, error, 'department');
      this.feedback.fail(this.form, element, error);
    } finally {
      this.dialog.disableClose = false;
      this.feedback.busy.set(false);
    }
  }
}
