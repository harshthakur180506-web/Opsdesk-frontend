import { inject } from '@angular/core';
import { Router } from '@angular/router';
import type { ActivatedRouteSnapshot, CanActivateFn, RouterStateSnapshot } from '@angular/router';
import { AuthStore } from './auth-store';

export const requireSession = async (
  _route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  try {
    return (
      (await auth.restore()) ||
      router.createUrlTree(['/login'], {
        queryParams: { returnUrl: state.url },
      })
    );
  } catch {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url, sessionUnavailable: '1' },
    });
  }
};

export function requirePermission(...permissions: string[]): CanActivateFn {
  return async (route, state) => {
    const auth = inject(AuthStore);
    const router = inject(Router);
    const session = await requireSession(route, state);
    if (session !== true) return session;
    return (
      permissions.some((permission) => auth.user()?.permissions.includes(permission)) ||
      router.createUrlTree(['/'])
    );
  };
}

export function safeReturnUrl(value: string | null): string {
  if (!value?.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
  if (
    [...value].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
  )
    return '/';
  return value;
}

export function takeFragmentToken(
  location: Pick<Location, 'hash' | 'pathname' | 'search'>,
  history: Pick<History, 'state' | 'replaceState'>,
): string | null {
  if (!location.hash) return null;
  const fragment = location.hash.slice(1);
  history.replaceState(history.state, '', location.pathname + location.search);
  return new URLSearchParams(fragment).get('token') || null;
}
