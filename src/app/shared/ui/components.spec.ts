import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { StatusChip } from './components';
import { Theme } from './theme';

describe('StatusChip', () => {
  it.each([
    ['PENDING', 'warning'],
    ['APPROVED', 'success'],
    ['ACTIVE', 'success'],
    ['REJECTED', 'danger'],
    ['CANCELLED', 'neutral'],
    ['DISABLED', 'neutral'],
    ['TERMINATED', 'danger'],
    ['INVITED', 'info'],
    ['OTHER', 'neutral'],
  ])('labels %s with %s', (status, tone) => {
    const fixture = TestBed.createComponent(StatusChip);
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
    const chip = fixture.nativeElement as HTMLElement;
    expect(chip.textContent).toBe(status);
    expect(chip.dataset['tone']).toBe(tone);
  });
});
describe('Theme', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem('opsdesk.theme');
    document.documentElement.removeAttribute('data-theme');
  });
  it('restores and persists only the theme preference', () => {
    localStorage.setItem('opsdesk.theme', 'dark');
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    const theme = TestBed.inject(Theme);
    expect(document.documentElement.dataset['theme']).toBe('dark');
    theme.toggle();
    expect(document.documentElement.dataset['theme']).toBe('light');
    theme.toggle();
    expect(writes.mock.calls).toEqual([
      ['opsdesk.theme', 'light'],
      ['opsdesk.theme', 'dark'],
    ]);
  });
});
