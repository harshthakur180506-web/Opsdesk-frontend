# OpsDesk design system

## Foundations

Angular loads `src/styles/theme.scss` before `src/styles.css`. The Sass entry uses Angular Material 3 `mat.theme`, system overrides and component overrides. Keep reusable values in `src/styles/_tokens.scss`. The global sheet contains shared layouts, auth forms, accessibility rules and responsive tables. Feature-specific rules live in the admin, leave, dashboard and app stylesheets.

- Use `--canvas` behind `--surface` cards. Use `--ink` for primary text, `--muted` for secondary text, `--line` for dividers and `--outline` for controls.
- The brand seed is #4338CA. Pair `--primary` with `--on-primary` for filled actions. Use `--teal` for text and progress against surfaces. The #0D9488 accent is decorative.
- `--space-1` through `--space-12` increase in 4px steps. Use `--control` (8px), `--card` (12px), `--dialog` (16px) and the light `--shadow`.
- Inter Latin variable loads locally with swap and a CSS weight range of 400 to 600. Use `--display` (32/40), `--h1` (28/36), `--h2` (22/30), `--h3` (18/26), `--body` (14/22) and `--small` (12/18). Tables and balances use tabular figures.
- The browser chooses a color scheme until the account menu sets an explicit preference. `Theme` applies the root data-theme attribute so overlays inherit it. The only persisted value is light or dark under `opsdesk.theme`. Storage failure leaves the in-memory selection available.

### Contrast

Relative luminance ratios for the token pairs, rounded to two decimals. Text targets 4.5 and control outlines target 3. Recheck actual rendered states, including overlays and focus, after palette changes.

| Pair | Light | Dark |
| --- | ---: | ---: |
| Success on success background | 6.56 | 8.78 |
| Warning on warning background | 6.65 | 8.94 |
| Danger on danger background | 5.96 | 7.96 |
| Info on info background | 6.73 | 8.30 |
| Neutral on neutral background | 5.53 | 6.74 |
| Primary on tint | 6.93 | 6.80 |
| Control outline on light canvas or dark surface | 3.46 | 5.57 |

## Components

Import standalone components from `src/app/shared/ui/components.ts`.

| Component | Usage |
| --- | --- |
| PageHeader | Set breadcrumb and optional description. Project one h1 and permitted actions. |
| Section | Set heading and project the content. |
| StatCard | Pass label, value and an SVG path for a 24-unit icon. Project a hint or link. Only show known values. |
| StatusChip | Bind status to the original label. ACTIVE and APPROVED use success, INVITED uses info, PENDING uses warning, REJECTED and TERMINATED use danger. CANCELLED, DISABLED and unknown codes use neutral. |
| DataTable | Wrap a semantic table in a named focusable region. Supply data-label on cells for the mobile layout. Set compact for denser rows. |
| Skeleton | Project loading text. Choose table, card or form for kind. |
| EmptyState | Project the message and optionally an action button with the action attribute. |
| ErrorState | Project a safe error and bind retry to the existing reload operation. |
| Logo and Avatar | Supply an accessible name on the surrounding link or menu button. Avatar takes name and displays initials. |

The existing ConfirmDialog in `src/app/admin/confirm-dialog.ts` inherits Material dialog tokens and action styles. Keep confirmation data and return semantics in the feature.

## Adding a screen

1. Follow the existing standalone, lazy route and permission patterns. Keep API state in the feature. Never persist credentials, user records or link fragments.
2. Start with an admin-panel or leave layout, project the page title into PageHeader and group related content in Section. Use outline Material form fields, visible labels and field-level errors.
3. Provide loading, retry, empty and populated states. Keep focus visible, preserve the accessible name of each action and allow long values to wrap.
4. Test both color schemes, reduced motion and keyboard navigation. The sidebar becomes a rail at 1050px and a modal drawer at 680px. Tables become cards at 900px. The calendar scrolls within its named region.
5. Run `npm run build`, `npm run lint` and `npm test -- --watch=false`. Review bundle warnings and verify the new screen with the appropriate accounts.

## Manual acceptance checklist

Repeat each row in light and dark at 360px, tablet and desktop widths. Use authorized test accounts and disposable records for submissions.

- [ ] `/login` on both tabs, `/register`, `/forgot-password`, `/reset-password`, `/accept-invitation` and `/account/password`. Check autofill, show/hide, errors, busy states and valid and expired links.
- [ ] `/` with employee, manager and administrator permissions. Check role, account details, permitted shortcuts, week dates, permission retry and the placeholder.
- [ ] `/departments` and `/employees`. Check filters, sorting, pagination, empty states, create/edit dialogs and confirmation.
- [ ] `/employees/new`, `/employees/:id`, `/employees/:id/edit`, `/employees/:id/hierarchy` and `/my-team`. Check manager selection, status changes, tree expansion and reporting links.
- [ ] `/leave`, `/leave/approvals` and `/leave/calendar`. Check balances, application, detail, cancellation, approval, rejection, month controls, legends and tooltips.
- [ ] `/admin/leave` and `/admin/holidays`. Check each permitted configuration tab, balance adjustment, holidays and working days.
- [ ] Use only Tab, Shift+Tab, Enter, Space, arrows and Escape. Check visible focus, menu and drawer dismissal, dialog focus return, mobile touch targets and the absence of horizontal page scrolling.
- [ ] Test theme persistence on reload, both logout actions, expired sessions, permission denial and unknown URLs. Verify existing redirects and confirm that only the theme choice is stored.
