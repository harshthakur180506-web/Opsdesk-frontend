import { Component, inject, input, output } from '@angular/core';
import type { OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { FormFeedback } from '../auth/form-feedback';
import { AdminApi } from './admin-api';
import type { EmployeeResponseDto } from './admin-api.generated';
import { mapAdminError } from './admin-forms';
import { ManagerPicker } from './manager-picker';

@Component({
  selector: 'app-manager-editor',
  imports: [ReactiveFormsModule, MatButtonModule, ManagerPicker],
  template: `
    <form #element (ngSubmit)="save(element)" [formGroup]="form">
      @if (feedback.message()) {
        <p role="alert" tabindex="-1">{{ feedback.message() }}</p>
      }
      <app-manager-picker
        [control]="form.controls.reportingManagerId"
        [excludeId]="employee().id"
        [currentLabel]="currentLabel()"
      />
      <button mat-flat-button type="submit" [disabled]="feedback.busy()">
        {{ feedback.busy() ? 'Saving…' : 'Save manager' }}
      </button>
      <button mat-button type="button" [disabled]="feedback.busy()" (click)="cancelled.emit()">
        Cancel
      </button>
    </form>
  `,
})
export class ManagerEditor implements OnInit {
  readonly employee = input.required<EmployeeResponseDto>();
  readonly currentLabel = input<string>();
  readonly saved = output<EmployeeResponseDto>();
  readonly cancelled = output<void>();
  private readonly api = inject(AdminApi);
  protected readonly form = new FormGroup({
    reportingManagerId: new FormControl<string | null>(null),
  });
  protected readonly feedback = new FormFeedback();

  ngOnInit() {
    this.form.controls.reportingManagerId.setValue(this.employee().reportingManagerId);
  }

  protected async save(element: HTMLFormElement) {
    if (!this.feedback.begin(this.form, element)) return;
    try {
      this.saved.emit(await this.api.updateEmployee(this.employee().id, this.form.getRawValue()));
    } catch (error) {
      if (mapAdminError(this.form, error, 'manager')) this.feedback.focusError(this.form, element);
      else this.feedback.fail(this.form, element, error);
    } finally {
      this.feedback.busy.set(false);
    }
  }
}
