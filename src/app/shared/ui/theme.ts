import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly root = inject(DOCUMENT).documentElement;
  readonly choice = signal<'light' | 'dark' | null>(null);
  constructor() {
    try {
      const saved = localStorage.getItem('opsdesk.theme');
      if (saved === 'light' || saved === 'dark') this.apply(saved);
    } catch {
      /* Storage can be unavailable in private browsing. */
    }
  }
  toggle() {
    const dark = this.choice()
      ? this.choice() === 'dark'
      : window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    this.apply(next);
    try {
      localStorage.setItem('opsdesk.theme', next);
    } catch {
      /* Keep the in-memory preference. */
    }
  }
  private apply(value: 'light' | 'dark') {
    this.choice.set(value);
    this.root.dataset['theme'] = value;
  }
}
