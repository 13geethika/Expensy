# NetWise Mobile Feature Parity Checklist

This checklist is based on the current upstream web app (`13geethika/Nestory`, `main`), the backend API/schema inspection, and the isolated Expo app in `netwise-mobile/`. It tracks functional parity separately from the visual redesign. **A screen existing is not proof that its workflow is production-ready.**

Status:
- **Done** — implemented in mobile and backed by an existing API or local calculation.
- **Partial** — core path exists, but web behavior or verification is missing.
- **Open** — not yet implemented.
- **Backend gap** — the current backend has no persistence/API support; do not fake a successful server workflow.

## Web feature inventory

The web app currently exposes Overview, Transactions, Budgets, Goals, Reports, and Split Expenses navigation; a top bar for notifications and quick-add; account/settings and household dialogs; and auth/invitation flows. Feature evidence includes `frontend/src/App.tsx`, `frontend/src/components/{OverviewPage,TransactionsPage,BudgetsPage,GoalsPage,ReportsPage,SplitExpensesPage,SettingsModal,Modals,Sidebar,TopBar}.tsx`, `frontend/src/lib/financeSelectors.ts`, and `frontend/src/lib/apiClient.ts`.

## Checklist

| Area | Existing web capability | Mobile status | Remaining work / verification |
|---|---|---|---|
| Authentication | Register, login, password reset, logout, session restore | **Partial** | Screens and SecureStore integration exist; verify full flows with a dedicated backend test database, token expiry, SMTP recovery, and reset behavior. |
| Invitation entry | Invitation preview, sign-in/register redirect, accept/decline | **Partial** | Native deep-link route and accept flow exist; test real email/browser-to-app links and invited-email mismatch. Existing email links still target web. |
| Profile and preferences | Profile, currency, language, light/dark/system theme, settings | **Partial** | Profile/currency update exists. Mobile language controls and persisted theme preference UI are missing; dark styling currently applies globally. |
| Personal and household spaces | Switch personal/shared space and select among multiple households | **Partial** | Personal/family switch and household picker exist; verify multiple-household selection and avoid stale scope state after membership changes. |
| Household lifecycle | Create, update, delete household; initial member and starter budgets | **Partial** | Create/update/delete flows exist. Verify the backend's shared-record conversion behavior and owner authorization with integration tests. |
| Family members | Member list, owner/member roles, remove member, leave household | **Partial** | List/remove/leave UI exists; verify owner and non-owner permissions against API. |
| Family invitations | Send, accept, decline, revoke invites; invitation status | **Partial** | Core API actions and screens exist; role choice and real email/deep-link flow need end-to-end testing. |
| Dashboard / overview | Period control, income/spending, category chart, goals/recent transactions, optional widgets | **Partial** | Monthly/yearly selector, date-filtered income/expense/balance, SVG cash-flow ring, sorted expense pie and percentage-badge list, and period-filtered recent transactions are implemented. Dashboard add shortcuts were removed; the center Add flow remains. Customizable/reorderable widget parity and device reconciliation remain. |
| Transaction list | Search, kind/date/member filters, sorting/grouping, pagination | **Partial** | Local search, date/member filters, sorting/grouping, and 20-record client pages exist; the API still loads the whole bootstrap dataset and filters need end-to-end testing. |
| Transaction create/edit | Income/expense, category, amount, date, notes, visibility, payer/payment details | **Partial** | The center Add flow now supports expense, income, and goal contribution; goal contributions use the existing linked-goal transaction API, and goal creation opens the existing goal form. Verify web-specific payment method, recurrence, payer selection, and permissions end-to-end. |
| Transaction delete/restore | Delete and undo/restore transaction, linked goal contribution behavior | **Partial** | Delete and immediate undo via the confirmed restore API are implemented, including linked contribution restoration. Verify behavior end-to-end, including a deleted goal and network failure. |
| Custom categories | Create, edit, archive custom income/expense categories with icon/color | **Partial** | Mobile category manager and confirmed API calls now exist; verify full server validation, category edits/archives, existing transactions, and budgets. |
| Budgets | Month selector, category caps, thresholds/alerts, create/update/delete | **Partial** | CRUD and month selection/spending display exist. The selected month only scopes displayed spending; month-specific limits are not persisted by the API. |
| Savings goals | Create, edit, delete, target progress, contribution history and add contribution | **Partial** | Main flows exist; test API semantics, shared-goal permissions, creator/member actions, and financial reconciliation. |
| Reports and analytics | Periods/custom ranges, income vs expense, category breakdown, trends, personal/household scope | **Partial** | Reports now include a selected-period savings rate, cumulative goal progress, monthly budget tracking, selectable month/year comparisons, income/expense inclusion toggles, and category composition charts, all derived from scoped bootstrap data. No report endpoint exists; member-level reports and device/data reconciliation remain unverified. |
| Split expenses | Separate groups/currencies, participants, equal/percentage/custom splits, balances, manual settlements, history | **Blocked by product decision** | The user chose to keep this blocked until the existing backend supports it. Web split expenses are a frontend-only domain (`ExpenseGroup`, split allocations and settlements); the inspected backend schema/API has no group-expense persistence. Do not silently drop it, store it as ordinary household expenses, or claim cross-device parity. |
| Notifications | Scoped notification list, unread state, mark-read and alerts | **Partial** | Notification display/read action exists in settings; web top-bar notification interaction and household/personal scoping need parity testing. Push preferences are not supported by the backend. |
| Overview customization | Choose enabled overview widgets and persist configuration | **Partial** | Mobile can configure and save summary, category-spend, goals, recent-transaction, and budget cards through the existing account preference endpoint. Split preview remains blocked with the split domain. |
| Receipts and account balances | Receipt upload or bank/account ledger if present | **Backend gap** | No matching receipt-storage or account-ledger API/schema was found. Mobile must not imply these exist. |
| Localization | English, Hindi, Telugu, French strings and localized dates/currency | **Open** | Web has `frontend/src/lib/i18n.ts`; mobile currently uses hard-coded English. |
| Mobile visual system | Dark forest-green background, lime/yellow highlights, rounded surfaces, compact charts | **In progress** | Shared palette/navigation and the new responsive dashboard period selector, cash-flow ring, and category list follow the references; complete visual review across remaining screens and iOS/Android form factors. |
| Data security | API authorization and household isolation | **Open for release** | Backend bootstrap exposes a global account directory per the audit; fix that issue, review exposed template credentials, and test cross-household authorization before release. |
| Native release | iOS/Android run, EAS profiles, signing and store configuration | **Partial** | Expo bundling works for both platforms. Device/simulator workflow tests, bundle IDs, signing, EAS builds and store release are still outstanding. |

## Acceptance gate

Do not mark feature parity complete until every **Partial**, **Open**, and **Backend gap** row has a tested outcome. Backend-gap items need an explicitly approved API/data design or a documented product decision that the mobile experience will not claim to support them. The existing website and its data must remain unchanged during mobile implementation.
