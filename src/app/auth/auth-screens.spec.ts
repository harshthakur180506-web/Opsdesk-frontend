import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { MatTabGroupHarness } from '@angular/material/tabs/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthApi } from './auth-api';
import { AuthStore } from './auth-store';
import { LinkPassword } from './link-password';
import { Login } from './login';

function fillInputs(element: HTMLElement, values: Record<string, string>): void {
  for (const [name, value] of Object.entries(values)) {
    const input = element.querySelector<HTMLInputElement>(`input[name="${name}"]`);
    if (!input) {
      throw new Error(`Could not find ${name}. Rendered HTML: ${element.innerHTML.slice(0, 2000)}`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function submit(element: HTMLElement): void {
  const button = element.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!button) throw new Error('Expected a submit button');
  button.click();
}

describe('Login screen', () => {
  let fixture: ComponentFixture<Login>;
  let element: HTMLElement;
  const login = vi.fn<(credentials: object) => Promise<void>>();

  beforeEach(async () => {
    login.mockReset();
    login.mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: { login } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap({ returnUrl: '/account/password' }) },
          },
        },
      ],
    });
    fixture = TestBed.createComponent(Login);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('submits email credentials and goes back to the requested page', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fillInputs(element, { email: 'owner@example.test', password: 'test-password' });
    await fixture.whenStable();
    submit(element);
    await fixture.whenStable();
    expect(login).toHaveBeenCalledExactlyOnceWith({
      email: 'owner@example.test',
      password: 'test-password',
    });
    expect(navigate).toHaveBeenCalledWith('/account/password');
  });

  it('submits organisation code, employee ID and password from the Employee ID tab', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const tabs = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatTabGroupHarness);
    await tabs.selectTab({ label: 'Employee ID' });
    fillInputs(element, {
      organizationSlug: 'test-org',
      employeeCode: 'EMP0001',
      password: 'test-password',
    });
    await fixture.whenStable();
    submit(element);
    await fixture.whenStable();
    expect(login).toHaveBeenCalledExactlyOnceWith({
      organizationSlug: 'test-org',
      employeeCode: 'EMP0001',
      password: 'test-password',
    });
  });

  it.each([
    [401, 'Invalid credentials'],
    [429, 'Too many attempts. Try again later.'],
  ] as const)('shows a useful error for HTTP %s', async (status, message) => {
    login.mockRejectedValue(new HttpErrorResponse({ status }));
    fillInputs(element, { email: 'owner@example.test', password: 'test-password' });
    await fixture.whenStable();
    submit(element);
    await fixture.whenStable();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(message);
  });
});

describe('Accept invitation screen', () => {
  const token = 'invitation-fragment-fixture';
  let originalUrl: string;
  let originalState: unknown;
  const acceptInvitation = vi.fn();

  async function render(fragment: string) {
    history.replaceState(null, '', `/accept-invitation${fragment}`);
    TestBed.configureTestingModule({
      imports: [LinkPassword],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { invitation: true } } } },
        { provide: AuthApi, useValue: { acceptInvitation } },
        { provide: AuthStore, useValue: { clearSession: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(LinkPassword);
    await fixture.whenStable();
    return fixture;
  }

  beforeEach(() => {
    originalUrl = location.pathname + location.search + location.hash;
    originalState = history.state as unknown;
    acceptInvitation.mockReset();
  });

  afterEach(() => history.replaceState(originalState, '', originalUrl));

  it('clears the token and submits the accepted OpenAPI payload once', async () => {
    acceptInvitation.mockReturnValue(of({ accepted: true }));
    const fixture = await render(`#token=${token}`);
    const element = fixture.nativeElement as HTMLElement;
    expect(location.hash).toBe('');
    fillInputs(element, { password: 'a-test-password', confirmation: 'a-test-password' });
    await fixture.whenStable();
    submit(element);
    await fixture.whenStable();
    expect(acceptInvitation).toHaveBeenCalledExactlyOnceWith({
      token,
      password: 'a-test-password',
    });
    expect(element.textContent).toContain('Your password is set.');
  });

  it.each(['missing', 'expired'] as const)(
    'shows the same message when the link is %s',
    async (state) => {
      acceptInvitation.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: { message: 'Invalid or expired invitation' },
            }),
        ),
      );
      const fixture = await render(state === 'missing' ? '' : `#token=${token}`);
      const element = fixture.nativeElement as HTMLElement;
      if (state === 'expired') {
        fillInputs(element, { password: 'a-test-password', confirmation: 'a-test-password' });
        await fixture.whenStable();
        submit(element);
        await fixture.whenStable();
      }
      expect(element.querySelector('[role="alert"]')?.textContent).toContain(
        'This invitation link is missing, expired, or already used.',
      );
    },
  );
});
