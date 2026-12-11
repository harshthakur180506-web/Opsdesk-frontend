import { Routes } from '@angular/router';
import { requireSession } from './auth/auth-route';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Dashboard · OpsDesk',
    canActivate: [requireSession],
    loadComponent: () => import('./pages/pages/dashboard').then((page) => page.Dashboard),
  },
  {
    path: 'login',
    title: 'Sign in · OpsDesk',
    loadComponent: () => import('./auth/login').then((page) => page.Login),
  },
  {
    path: 'register',
    title: 'Register · OpsDesk',
    loadComponent: () => import('./auth/register').then((page) => page.Register),
  },
  {
    path: 'accept-invitation',
    title: 'Accept invitation · OpsDesk',
    data: { invitation: true },
    loadComponent: () => import('./auth/link-password').then((page) => page.LinkPassword),
  },
  {
    path: 'forgot-password',
    title: 'Forgot password · OpsDesk',
    loadComponent: () => import('./auth/forgot-password').then((page) => page.ForgotPassword),
  },
  {
    path: 'reset-password',
    title: 'Reset password · OpsDesk',
    loadComponent: () => import('./auth/link-password').then((page) => page.LinkPassword),
  },
  {
    path: 'account/password',
    title: 'Change password · OpsDesk',
    canActivate: [requireSession],
    loadComponent: () => import('./auth/account-password').then((page) => page.AccountPassword),
  },
  { path: '**', redirectTo: '' },
];
