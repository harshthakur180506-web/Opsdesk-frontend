import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthStore } from './auth/auth-store';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: { user: signal(null), restoring: signal(false) } },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('renders the OpsDesk home link and the route outlet', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('header a')?.textContent).toContain('OpsDesk');
    expect(compiled.querySelector('main router-outlet')).not.toBeNull();
  });
});
