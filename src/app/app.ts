import { NgTemplateOutlet } from '@angular/common';
import { RouterLinkActive } from '@angular/router';
import { Logo, Avatar } from './shared/ui/components';
import { Theme } from './shared/ui/theme';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { AuthStore } from './auth/auth-store';
import { approvals, management, holidays, granted } from './leave/access';

@Component({
  imports: [
    Logo,
    Avatar,
    RouterLinkActive,
    NgTemplateOutlet,
    RouterOutlet,
    RouterLink,
    MatButtonModule,
    MatMenuModule,
  ],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly matchPath = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  } as const;
  protected organisation(id: unknown) {
    return typeof id === 'string' && id ? id : 'Platform account';
  }
  protected readonly theme = inject(Theme);
  protected readonly leaveAccess = { approvals, management, holidays, granted };
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthStore);
  protected readonly signingOut = signal(false);

  protected async logout(allDevices: boolean): Promise<void> {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    let failed = false;
    try {
      await this.auth.logout(allDevices);
    } catch {
      failed = true;
    } finally {
      this.signingOut.set(false);
      await this.router.navigate(['/login'], {
        queryParams: failed ? { signOutFailed: '1' } : {},
        replaceUrl: true,
      });
    }
  }
}
