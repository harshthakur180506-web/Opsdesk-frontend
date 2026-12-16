import { Component, inject, signal, resource } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
  MatDialog,
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';
import { readApiError } from '../auth/form-feedback';
import { LeaveApi } from './leave-api';
import { message } from './shared';
import type { ApplyLeaveDto, TypeResponseDto } from './leave-api.generated';

export interface Field {
  key: string;
  label: string;
  kind?: 'checkbox' | 'number' | 'date' | 'textarea' | 'select';
  value?: string | number | boolean | null;
  optional?: boolean;
  min?: number;
  max?: number;
  step?: number;
  pattern?: string;
  choices?: string[];
  nonzero?: boolean;
}
export interface EditorData {
  title: string;
  description?: string;
  fields: Field[];
  action: string;
  save: (values: Values) => Promise<unknown>;
  stale?: boolean;
}
export class Values {
  constructor(private data: FormData) {}
  text(key: string) {
    return String(this.data.get(key) ?? '').trim();
  }
  number(key: string) {
    return Number(this.text(key));
  }
  checked(key: string) {
    return this.data.has(key);
  }
}
export function edit(dialog: MatDialog, data: EditorData) {
  return firstValueFrom(
    dialog
      .open<Editor, EditorData, { notice?: string } | undefined>(Editor, {
        data,
        width: '480px',
        maxWidth: '96vw',
      })
      .afterClosed(),
  );
}
class Submission {
  ref = inject(MatDialogRef);
  busy = signal(false);
  error = signal('');
  errors = signal<Record<string, string>>({});
  async submit(form: HTMLFormElement, save: () => Promise<unknown>, stale = false) {
    if (this.busy() || !form.reportValidity()) return;
    this.error.set('');
    this.errors.set({});
    this.busy.set(true);
    this.ref.disableClose = true;
    try {
      await save();
      this.ref.close({});
    } catch (e) {
      const { status, details } = readApiError(e);
      if (stale && (status === 404 || status === 409)) {
        this.ref.close({ notice: message(e) + ' List refreshed.' });
        return;
      }
      const fields: Record<string, string> = {};
      for (const detail of details) {
        const d = detail as { field?: string; messages?: string[] } | null;
        if (d?.field && d.messages?.[0]) fields[d.field] = d.messages[0];
      }
      if (status === 409 && form.elements.namedItem('holidayDate'))
        fields['holidayDate'] = 'A holiday already exists on this date.';
      this.errors.set(fields);
      this.error.set(message(e));
      const first = form.elements.namedItem(Object.keys(fields)[0]);
      if (first instanceof HTMLElement) first.focus();
      else form.querySelector<HTMLElement>('[role=alert]')?.focus();
    } finally {
      this.busy.set(false);
      this.ref.disableClose = false;
    }
  }
}
@Component({
  imports: [MatDialogModule, MatButtonModule],
  template: ` <h2 mat-dialog-title>{{ data.title }}</h2>
    <form class="leave-form" #form (submit)="$event.preventDefault(); save(form)">
      <mat-dialog-content>
        @if (data.description) {
          <p>{{ data.description }}</p>
        }
        @for (f of data.fields; track f.key) {
          <label [for]="'leave-' + f.key"
            >{{ f.label }}
            @switch (f.kind) {
              @case ('checkbox') {
                <input
                  type="checkbox"
                  [id]="'leave-' + f.key"
                  [name]="f.key"
                  [checked]="f.value === true"
                  [attr.aria-describedby]="f.key + '-error'"
                />
              }
              @case ('textarea') {
                <textarea
                  [id]="'leave-' + f.key"
                  [name]="f.key"
                  [required]="!f.optional"
                  [attr.minlength]="f.min"
                  [attr.maxlength]="f.max"
                  [attr.aria-describedby]="f.key + '-error'"
                  (input)="validate($event, f)"
                ></textarea>
              }
              @case ('select') {
                <select
                  [id]="'leave-' + f.key"
                  [name]="f.key"
                  [attr.aria-describedby]="f.key + '-error'"
                >
                  @for (choice of f.choices; track choice) {
                    <option [selected]="choice === f.value">{{ choice }}</option>
                  }
                </select>
              }
              @default {
                <input
                  [id]="'leave-' + f.key"
                  [name]="f.key"
                  [type]="f.kind ?? 'text'"
                  [value]="f.value ?? ''"
                  [required]="!f.optional"
                  [attr.min]="f.min"
                  [attr.max]="f.max"
                  [attr.step]="f.step"
                  [attr.maxlength]="f.kind ? null : f.max"
                  [attr.pattern]="f.pattern"
                  [attr.aria-describedby]="f.key + '-error'"
                  (input)="validate($event, f)"
                />
              }
            }
            <small [id]="f.key + '-error'">{{ errors()[f.key] }}</small>
          </label>
        }
        <p role="alert" tabindex="-1">{{ error() }}</p>
      </mat-dialog-content>
      <mat-dialog-actions
        ><button mat-button type="button" mat-dialog-close [disabled]="busy()">Back</button>
        <button mat-flat-button type="submit" [disabled]="busy()">
          {{ busy() ? 'Saving…' : data.action }}
        </button></mat-dialog-actions
      >
    </form>`,
})
export class Editor extends Submission {
  data = inject<EditorData>(MAT_DIALOG_DATA);
  validate(event: Event, f: Field) {
    const input = event.target as HTMLInputElement;
    const v = input.value.trim();
    input.setCustomValidity(
      f.nonzero && Number(v) === 0
        ? 'Enter a non-zero adjustment.'
        : !f.optional && v.length < (f.kind === 'textarea' ? (f.min ?? 1) : 1)
          ? 'Enter at least ' + (f.min ?? 1) + ' characters.'
          : '',
    );
  }
  save(form: HTMLFormElement) {
    return this.submit(form, () => this.data.save(new Values(new FormData(form))), this.data.stale);
  }
}
@Component({
  imports: [MatDialogModule, MatButtonModule],
  template: ` <h2 mat-dialog-title>Apply for leave</h2>
    <form #form class="leave-form" (submit)="$event.preventDefault(); apply(form)">
      <mat-dialog-content>
        <label
          >Leave type<select
            name="leaveTypeId"
            required
            aria-describedby="policy"
            (change)="type.set(typeInput.value)"
            #typeInput
          >
            <option value="">Choose a type</option>
            @for (t of types; track t.id) {
              <option [value]="t.id">{{ t.name }}</option>
            }</select
          >{{ errors()['leaveTypeId'] }}</label
        >
        <div id="policy" aria-live="polite">
          @if (policy.isLoading()) {
            Loading policy…
          } @else if (policy.error()) {
            <p role="alert">{{ message(policy.error()) }}</p>
            <button type="button" mat-button (click)="policy.reload()">Retry</button>
          } @else if (policy.value(); as p) {
            <p>
              Minimum notice {{ p.minNoticeDays ?? 0 }} days · Maximum consecutive days
              {{ p.maxConsecutiveDays ?? 'unlimited' }}
            </p>
          }
        </div>
        @for (edge of ['start', 'end']; track edge) {
          <label
            >{{ edge === 'start' ? 'Start date' : 'End date'
            }}<input
              type="date"
              [name]="edge + 'Date'"
              #day
              (input)="setDate(edge, day.value)"
              required
              min="0001-01-01"
              max="9999-12-31"
            />{{ errors()[edge + 'Date'] }}</label
          >
          @if (
            policy.hasValue() && policy.value().allowHalfDay && (edge === 'start' || !singleDay())
          ) {
            <label
              >{{ singleDay() ? 'Day portion' : edge === 'start' ? 'First day' : 'Last day'
              }}<select [name]="edge + 'Part'">
                <option value="FULL">Full day</option>
                <option value="FIRST_HALF">First half</option>
                <option value="SECOND_HALF">Second half</option></select
              >{{ errors()[edge + 'Part'] }}</label
            >
          }
        }
        <label
          >Reason (optional, up to 500 characters)<textarea name="reason" maxlength="500"></textarea
          >{{ errors()['reason'] }}</label
        >
        <p role="alert" tabindex="-1">{{ error() }}</p>
      </mat-dialog-content>
      <mat-dialog-actions
        ><button mat-button type="button" mat-dialog-close [disabled]="busy()">Back</button>
        <button mat-flat-button type="submit" [disabled]="busy() || !policy.hasValue()">
          {{ busy() ? 'Submitting…' : 'Submit request' }}
        </button></mat-dialog-actions
      >
    </form>`,
})
export class ApplyForm extends Submission {
  api = inject(LeaveApi);
  message = message;
  types = inject<TypeResponseDto[]>(MAT_DIALOG_DATA).filter((t) => t.isActive);
  type = signal('');
  start = signal('');
  end = signal('');
  singleDay = () => !!this.start() && this.start() === this.end();
  setDate(edge: string, value: string) {
    (edge === 'start' ? this.start : this.end).set(value);
  }
  policy = resource({
    params: () => this.type() || undefined,
    loader: ({ params }) => this.api.policy(params),
  });
  apply(form: HTMLFormElement) {
    const policy = this.policy.hasValue() ? this.policy.value() : undefined;
    if (!policy) return;
    const v = new Values(new FormData(form));
    const part = (key: string): ApplyLeaveDto['startPart'] => {
      const value = v.text(key);
      return policy.allowHalfDay && (value === 'FIRST_HALF' || value === 'SECOND_HALF')
        ? value
        : 'FULL';
    };
    const startDate = v.text('startDate'),
      endDate = v.text('endDate');
    const startPart = part('startPart');
    return this.submit(form, () =>
      this.api.apply({
        leaveTypeId: v.text('leaveTypeId'),
        startDate,
        endDate,
        startPart,
        endPart: startDate === endDate ? startPart : part('endPart'),
        reason: v.text('reason'),
      }),
    );
  }
}
