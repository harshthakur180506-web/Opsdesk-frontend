import { Component, input, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import type { FormControl } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { fieldError } from './form-feedback';

@Component({
  selector: 'app-password-field',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <mat-form-field appearance="outline">
      <mat-label>{{ label() }}</mat-label>
      <input
        matInput
        [type]="visible() ? 'text' : 'password'"
        [formControl]="control()"
        [name]="name()"
        [attr.autocomplete]="autocomplete()"
        required
      />
      <button
        mat-button
        matSuffix
        [attr.aria-pressed]="visible()"
        type="button"
        (click)="visible.set(!visible())"
        [attr.aria-label]="(visible() ? 'Hide ' : 'Show ') + label().toLowerCase()"
      >
        {{ visible() ? 'Hide' : 'Show' }}
      </button>
      @if (hint()) {
        <mat-hint>{{ hint() }}</mat-hint>
      }
      @if (control().invalid) {
        <mat-error>{{ fieldError(control()) }}</mat-error>
      }
    </mat-form-field>
  `,
})
export class PasswordField {
  readonly control = input.required<FormControl<string>>();
  readonly name = input.required<string>();
  readonly label = input.required<string>();
  readonly autocomplete = input<'current-password' | 'new-password'>('new-password');
  readonly hint = input('');
  protected readonly fieldError = fieldError;
  protected readonly visible = signal(false);
}
