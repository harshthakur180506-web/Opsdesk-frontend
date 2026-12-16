import { Routes } from '@angular/router';
import { requirePermission, requireSession } from './auth/auth-route';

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
  {
    path: 'departments',
    title: 'Departments · OpsDesk',
    canActivate: [requirePermission('department.read')],
    loadComponent: () => import('./admin/departments').then((page) => page.Departments),
  },
  {
    path: 'employees',
    title: 'Employees · OpsDesk',
    canActivate: [requirePermission('employee.read')],
    loadComponent: () => import('./admin/employees').then((page) => page.Employees),
  },
  {
    path: 'employees/new',
    title: 'Create employee · OpsDesk',
    canActivate: [requirePermission('employee.create')],
    loadComponent: () => import('./admin/employee-form').then((page) => page.EmployeeForm),
  },
  {
    path: 'employees/:id/edit',
    title: 'Edit employee · OpsDesk',
    canActivate: [requirePermission('employee.read'), requirePermission('employee.update')],
    loadComponent: () => import('./admin/employee-form').then((page) => page.EmployeeForm),
  },
  {
    path: 'employees/:id/hierarchy',
    title: 'Reporting hierarchy · OpsDesk',
    canActivate: [requirePermission('employee.read')],
    loadComponent: () => import('./admin/hierarchy').then((page) => page.Hierarchy),
  },
  {
    path: 'employees/:id',
    title: 'Employee details · OpsDesk',
    canActivate: [requirePermission('employee.read')],
    loadComponent: () => import('./admin/employee-detail').then((page) => page.EmployeeDetail),
  },
  {
    path: 'my-team',
    title: 'My team · OpsDesk',
    canActivate: [requirePermission('employee.direct-reports.read')],
    loadComponent: () => import('./admin/reporting-list').then((page) => page.MyTeam),
  },
  { path: '**', redirectTo: '' },
];
