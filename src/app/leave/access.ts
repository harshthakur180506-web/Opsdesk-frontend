export const approvals = ['leave.approve.team', 'leave.approve.any'];
export const tabs = [
  { key: 'types', label: 'Leave types', permission: 'leave.type.manage' },
  { key: 'policy', label: 'Policies', permission: 'leave.policy.manage' },
  { key: 'balances', label: 'Employee balances', permission: 'leave.balance.manage' },
  { key: 'runs', label: 'Runs', permission: 'leave.allocation.run' },
];
export const management = tabs.map((t) => t.permission);
export const holidays = ['holiday.manage', 'organization.settings.manage'];
export function granted(permissions: readonly string[], options: string[]) {
  return options.some((p) => permissions.includes(p));
}
