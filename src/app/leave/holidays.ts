import { Component, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { LeavePage, message } from './shared';
import { edit } from './dialogs';
import { weekdays } from './calendar';
import type { HolidayResponseDto } from './leave-api.generated';
@Component({
  imports: [MatButtonModule],
  template: ` <section class="leave">
    <h1>Holidays and working days</h1>
    <p role="status">{{ notice() }}</p>
    @if (can('holiday.manage')) {
      <div class="bar">
        <label
          >Year<input
            type="number"
            required
            min="1"
            max="9999"
            #y
            [value]="year()"
            (change)="y.reportValidity() && change({ year: y.value })"
        /></label>
        <button mat-flat-button (click)="holiday()">Add holiday</button>
      </div>
      @if (!can('holiday.read')) {
        <p>Holiday read access is required to view existing holidays.</p>
      } @else if (list.isLoading()) {
        <p role="status">Loading holidays…</p>
      } @else if (list.error()) {
        <p role="alert">
          {{ message(list.error()) }} <button mat-button (click)="list.reload()">Retry</button>
        </p>
      } @else {
        @for (h of list.value(); track h.id) {
          <div class="bar panel">
            <time>{{ h.holidayDate }}</time
            ><strong>{{ h.name }}</strong> <button mat-button (click)="holiday(h)">Edit</button
            ><button mat-button (click)="remove(h)">Delete</button>
          </div>
        } @empty {
          <p>No holidays in {{ year() }}.</p>
        }
      }
    }
    @if (can('organization.settings.manage')) {
      <h2>Working days</h2>
      @if (settings.isLoading()) {
        <p role="status">Loading working days…</p>
      } @else if (settings.error()) {
        <p role="alert">
          {{ message(settings.error()) }}
          <button mat-button (click)="settings.reload()">Retry</button>
        </p>
      } @else if (settings.value(); as s) {
        <form #form (submit)="$event.preventDefault(); save(form)">
          <fieldset class="bar" aria-describedby="day-error">
            <legend>Choose at least one working day</legend>
            @for (day of days; track day) {
              <label
                ><input
                  type="checkbox"
                  name="workingDays"
                  [value]="$index + 1"
                  [checked]="s.workingDays.includes($index + 1)"
                />{{ day }}</label
              >
            }
          </fieldset>
          <p id="day-error" role="alert">{{ error() }}</p>
          <button mat-flat-button type="submit" [disabled]="busy()">Save working days</button>
        </form>
      }
    }
  </section>`,
})
export class Holidays extends LeavePage {
  days = weekdays;
  busy = signal(false);
  error = signal('');
  list = resource({
    params: () =>
      this.can('holiday.manage') && this.can('holiday.read') ? this.year() : undefined,
    loader: ({ params }) => this.api.holidays(params),
  });
  settings = resource({
    params: () => (this.can('organization.settings.manage') ? true : undefined),
    loader: () => this.api.settings(),
  });
  async holiday(h?: HolidayResponseDto) {
    let target = this.year();
    if (
      await edit(this.dialog, {
        title: h ? 'Edit holiday' : 'Add holiday',
        action: 'Save',
        fields: [
          { key: 'name', label: 'Name', value: h?.name, max: 200 },
          { key: 'holidayDate', label: 'Date', kind: 'date', value: h?.holidayDate },
        ],
        save: (v) => {
          const holidayDate = v.text('holidayDate');
          target = Number(holidayDate.slice(0, 4));
          return this.api.saveHoliday({ name: v.text('name'), holidayDate }, h?.id);
        },
      })
    ) {
      this.notice.set('Holiday saved.');
      if (target !== this.year()) await this.change({ year: target });
      else this.list.reload();
    }
  }
  async remove(h: HolidayResponseDto) {
    if (
      await edit(this.dialog, {
        title: 'Delete holiday?',
        action: 'Delete',
        description: h.name + ' · ' + h.holidayDate,
        fields: [],
        save: () => this.api.deleteHoliday(h.id),
      })
    ) {
      this.notice.set('Holiday deleted.');
      this.list.reload();
    }
  }
  async save(form: HTMLFormElement) {
    if (this.busy()) return;
    this.error.set('');
    this.notice.set('');
    const workingDays = new FormData(form).getAll('workingDays').map(Number);
    if (!workingDays.length) {
      this.error.set('Select at least one working day.');
      form.querySelector('input')?.focus();
      return;
    }
    this.busy.set(true);
    try {
      await this.api.settings({ workingDays });
      this.notice.set('Working days saved.');
      this.settings.reload();
    } catch (e) {
      this.error.set(message(e));
      form.querySelector('input')?.focus();
    } finally {
      this.busy.set(false);
    }
  }
}
