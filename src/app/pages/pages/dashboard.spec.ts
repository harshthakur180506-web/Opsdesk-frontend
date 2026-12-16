import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dashboard } from './dashboard';
import { signal } from '@angular/core';
import { AuthStore } from '../../auth/auth-store';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        {
          provide: AuthStore,
          useValue: {
            user: signal({
              fullName: 'Test Owner',
              roleCode: 'ORG_ADMIN',
              organizationId: 'test-organisation',
              permissions: ['department.read', 'employee.direct-reports.read'],
            }),
            profileUnavailable: signal(false),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the account and only actions granted by permissions', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Test Owner');
    expect(element.querySelector('.identity')?.textContent).toContain('ORG_ADMIN');
    expect(element.querySelector('.identity')?.textContent).toContain('test-organisation');
    expect([...element.querySelectorAll('.actions li')].map((item) => item.textContent)).toEqual([
      'View departments',
      'View your direct reports',
    ]);
    expect(element.querySelector('details')?.textContent).toContain('employee.direct-reports.read');
  });
});
