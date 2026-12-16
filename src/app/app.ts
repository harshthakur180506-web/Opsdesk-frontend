import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { AuthStore } from './auth/auth-store';
import { approvals, management, holidays, granted } from './leave/access';

@Component({
  imports: [RouterOutlet, RouterLink, MatButtonModule, MatMenuModule],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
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
