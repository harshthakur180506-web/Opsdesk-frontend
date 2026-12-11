import { inject } from '@angular/core';
import { Router } from '@angular/router';
import type { CanActivateFn } from '@angular/router';
import { AuthStore } from './auth-store';

export const requireSession: CanActivateFn = async (_route, state) => {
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
