# NetWise Mobile Architecture Audit

## Audit scope and confidence

The active workspace is `/Users/bodapati/Desktop/Initatives/Expensy`. At the start of the audit it contained only `Expensy.code-workspace`; this audit and the isolated `netwise-mobile/` project have since been added. The workspace has no local web or backend source and no available `origin/main`. The workspace file references an `Expensy/` child folder, which is not present.

The user supplied the GitHub paths [`13geethika/Nestory/backend`](https://github.com/13geethika/Nestory/tree/main/backend) and [`13geethika/Nestory/frontend`](https://github.com/13geethika/Nestory/tree/main/frontend). Their `main` branch contains a Node.js/PostgreSQL backend and React frontend. The Vercel URL also serves a page titled “Nestwise — Shared Household & Personal Finance.” The source branding is **Nestwise**; this mobile app follows the user-directed **NetWise** brand.

The sibling checkout [`../Nestory`](../Nestory) is behind the GitHub `main` branch and has pre-existing uncommitted changes. It was inspected read-only and has not been modified. Its working tree differs from the remote source (including the local Supabase prototype), so the remote repository is the source of truth for the backend and current frontend architecture described below.

Five visual reference images were supplied with the latest mobile redesign request. They show dark forest-green surfaces, pale lime/green cards, vivid yellow-lime actions, rounded cards, and compact financial charts. The app is being updated to follow this direction; reference images remain read-only and are not copied into app assets.

## 1. Existing architecture

| Area | Confirmed finding |
|---|---|
| Active workspace | Contains this audit and the new isolated `netwise-mobile/` project; no web or backend application source is checked out here. |
| Remote frontend | React 19 + TypeScript + Vite, CSS Modules/design tokens, Recharts. The full-stack source is under `frontend/`; its API client is `frontend/src/lib/apiClient.ts`. |
| Remote backend | Node.js ES modules, native HTTP server, `pg` PostgreSQL driver and Nodemailer, under `backend/`. Node `>=22.5`. Render deployment instructions are in the repository README. |
| Database | PostgreSQL schema is created idempotently by `backend/db.mjs`; there is no Supabase schema in the remote backend. |
| Deployed API | The deployed frontend bundle references `https://nestory-14p8.onrender.com`; this is the observed API host, not a separately verified service-level agreement. |
| Local sibling | `../Nestory` has uncommitted changes and is five commits behind `origin/main`. Do not overwrite or use it as the backend source. |
| Design reference | Five screenshots are now available in conversation; dark green/lime premium finance styling is the visual target. |

## 2. Existing API endpoints

The backend is a Node.js HTTP API in `backend/server.mjs`. The frontend API wrapper in `frontend/src/lib/apiClient.ts` confirms request shapes and response payloads. The observed deployed base URL is `https://nestory-14p8.onrender.com`; mobile requests must use HTTPS and `Authorization: Bearer <token>` for protected routes.

| Method | Path | Purpose / auth |
|---|---|---|
| `GET` | `/api/health` | Database/service health; public. |
| `POST` | `/api/auth/register` | Register; returns bearer token and bootstrap. |
| `POST` | `/api/auth/login` | Login; returns bearer token and bootstrap. |
| `POST` | `/api/auth/logout` | Revoke current session. |
| `POST` | `/api/auth/forgot-password` | Request 6-digit reset OTP. |
| `POST` | `/api/auth/reset-password` | Verify OTP and change password. |
| `GET` | `/api/bootstrap` | Authenticated initial dataset: user, households, members, transactions, budgets, goals, categories, invitations and notifications. |
| `PATCH` | `/api/account` | Update profile preferences. |
| `POST`, `PUT /:id`, `PATCH /:id/visibility`, `DELETE /:id` | `/api/transactions` | Create, update, change visibility, delete transactions. Authenticated; creator checks are implemented on update/delete. |
| `POST` | `/api/transactions/restore` | Restore a deleted transaction and optional contribution. |
| `POST`, `PUT /:id`, `DELETE /:id` | `/api/budgets` | Create, update, delete budgets. |
| `POST`, `PUT /:id`, `DELETE /:id` | `/api/goals` | Create/update/delete goals; contributions can be created through goal creation or a linked `goal_contribution` transaction. |
| `POST`, `PUT /:id`, `PATCH /:id/archive` | `/api/categories` | Manage custom categories. |
| `POST` | `/api/households` | Create household and optional invitations. |
| `PATCH /:id`, `DELETE /:id` | `/api/households` | Update/delete household. |
| `POST` | `/api/households/:id/invitations` | Owner sends an invitation. |
| `GET` | `/api/invitations/:id/preview` | Public invitation preview. |
| `POST /:id/accept`, `POST /:id/decline`, `DELETE /:id` | `/api/invitations` | Process or revoke invitation. |
| `DELETE` | `/api/households/:id/members/:memberId` | Owner removes member or non-owner leaves. |
| `POST` | `/api/notifications/mark-read` | Mark personal/household notifications read. |

There are no separate transaction list, search, filter, pagination, analytics/report, receipt-upload, or financial-account endpoints. The web client fetches the complete bootstrap and computes several views locally. `monthKey` can be sent with budget writes to evaluate alerts, but the budget schema does not persist a budget month. No token-refresh endpoint exists; sessions have a fixed 30-day expiry and expired tokens receive `401`.

The API source and typed web wrapper are available remotely; no OpenAPI specification was found. Implement mobile calls from these verified paths and payloads, and validate responses at runtime rather than inferring additional endpoints.

## 3. Database schema

`backend/db.mjs` creates the PostgreSQL schema (`CREATE TABLE IF NOT EXISTS`) and indexes at backend startup. The confirmed tables are:

- `users`: profile fields, password hash, currency/language/theme preferences and widget configuration.
- `sessions`: opaque bearer token, owning user and fixed expiry.
- `households`, `household_members`, `invitations`: household ownership/membership and invitation lifecycle (`owner`/`member`).
- `custom_categories`: per-user income/expense categories.
- `transactions`: personal/household records; kind is `income`, `expense`, `transfer`, or `goal_contribution`; visibility is `personal` or `shared`.
- `budget_plans`: household/personal category limit and alert thresholds.
- `savings_goals`, `goal_contributions`: goal target/timeframe and contribution history.
- `notifications`, `alert_triggers`: persisted notifications and deduplication keys for alerts.
- `password_reset_otps`, `email_outbox`: password-reset verification and recorded email delivery.

The backend connects to PostgreSQL using `DATABASE_URL` and the `pg` driver. It does not use Supabase or RLS in this source; authorization is implemented in API handlers and bootstrap queries. Financial `amount`, `limit_amount`, and `target_amount` fields use `DOUBLE PRECISION`; backend helpers round accepted amounts to two decimal places. They are not stored as integer cents.

No separate financial-account or receipt table/storage integration exists. Budget rows have no month key, and savings balances are derived from goal contributions rather than a separate cash/bank balance ledger.

## 4. Existing business logic

The remote frontend defines TypeScript models and client selectors in `frontend/src/types/finance.ts` and `frontend/src/lib/financeSelectors.ts`. The backend constructs bootstrap data in `backend/workspaceService.mjs` and evaluates budget/goal notifications in that service. Observed behavior includes:

- Bootstrap scopes a user's transactions to their own records plus shared transactions in their households; personal budgets/goals are owner-scoped and household records are membership-scoped.
- Period grouping and income/expense totals.
- `availableToPlan = income - expenses`; the frontend filters `income`, `expense`, and `goal_contribution` separately.
- Category budget usage and server budget alerts use transactions of kind `expense`.
- Goal progress uses `goal_contributions`; a linked transaction of kind `goal_contribution` is also stored, so clients must not add transaction amounts and contribution totals together as two sources of savings.
- Reports and charts are derived from bootstrap data in the frontend; there is no report endpoint.
- Split allocation and settlement are frontend concepts; the remote backend schema/API has no split-expense endpoints or split-expense table.

The frontend is the source of display/report calculations; it uses JavaScript `number` values. Backend money also uses floating-point columns but rounds inputs to two decimal places. Mobile should avoid binary floating-point arithmetic for user-entered money and preserve the API's decimal JSON contract. Do not introduce alternate balance or contribution arithmetic. Budget alert evaluation is backend-side, but monthly reports and comparisons are not.

## 5. Features that can be reused

Reusable while retaining the **Nestwise** API/domain and the user-directed NetWise mobile branding:

- Existing backend REST contract, bearer-session authentication and bootstrap response types.
- Existing finance terminology and frontend domain types/selectors.
- Existing calculation behavior for income/expense separation, category budgets and savings goals as reference behavior.
- Backend invitation, household, transaction, budget, goal, notification and email workflows.

Not present or not safe to treat as completed features:

- The sibling checkout's Supabase client/schema; those do not match the remote Node/PostgreSQL backend.
- Client-side filters as an authorization boundary.
- A bank/account balance ledger, receipt uploads, server-side reports, server-side search/pagination, or split expense persistence.
- Client-derived reports as authoritative server calculations.

## 6. Missing backend functionality and information

The primary API and PostgreSQL schema are available, but these requested capabilities are absent or need verification before production:

- Receipt uploads and secure file storage.
- Search/filter/date/member filtering and pagination at the API level; bootstrap returns the whole dataset.
- A persisted financial account/balance model and balance reconciliation.
- A dedicated contribution endpoint; contributions are created through goal create or linked transactions.
- Report endpoints, server-side report definitions, and custom-range report calculations.
- Split-expense persistence/API. The user chose to keep split expenses blocked until the existing backend supports it; do not model splits as ordinary transactions.
- Month-specific budget persistence (the write request can include `monthKey`, but `budget_plans` does not store it).
- `selected` transaction visibility, `admin` role, household permission matrix, and personal-vs-household switch are not supported by the schema/API contract.
- Integration coverage for cross-household data isolation and request manipulation was not confirmed in `backend/test-api.mjs`.
- A complete 15-screen design file was not supplied; five screenshots were supplied as the visual direction.

Security items found during the architecture read:

- `backend/workspaceService.mjs` builds `knownAccounts` using an unfiltered query of every user row, including email addresses, and includes the result in each authenticated bootstrap. Restrict this directory to data the requesting user is authorized to see before release.
- `backend/.env.example` in the public repository contains a PostgreSQL connection string with credential-shaped fields. Treat those credentials as exposed: rotate/revoke them if valid, remove the value from the template/history as appropriate, and use placeholders/secrets only. The value is intentionally not reproduced here.
- Password recovery distinguishes unknown email addresses and, when SMTP is unavailable, the API can return the OTP in its response. Review account-enumeration and preview-OTP behavior and ensure production configuration never exposes reset codes to clients.
- The API does not provide RLS; correctness depends on every API handler and bootstrap query enforcing household isolation. This requires targeted authorization tests before any production mobile release.

## 7. Mobile application architecture

The isolated `netwise-mobile/` Expo project has been created in the active workspace. The sibling web app and its pre-existing uncommitted changes were not modified. The written brand brief and five screenshot references guide the visual design.

Implemented stack: React Native, Expo, TypeScript, Expo Router, TanStack Query, React Hook Form, Zod, Expo SecureStore, and Zustand for small client-only state that is not server data.

Implemented module boundaries:

- `app/`: Expo Router layouts, auth/onboarding route groups, and five-tab navigation.
- `features/`: auth, household, dashboard, transactions, budgets, savings, family, reports, and settings screens/workflows.
- `services/` and `api/`: one HTTPS client, Expo SecureStore bearer-token integration, typed wrappers for the confirmed API paths, runtime response validation, centralized errors, TanStack Query caching and invalidation. Do not invent report, account, receipt or pagination endpoints.
- `components/`, `theme/`, `assets/`: accessible native controls, design tokens, charts, and brand assets.
- `hooks/`, `store/`, `types/`, `utils/`, `constants/`: shared hooks, minimal client state, validated domain types, safe money/date helpers, and non-secret configuration.

Use the backend as the authority for household access and financial records; frontend permissions are UX only. Store bearer tokens in SecureStore; never ship `DATABASE_URL` or private credentials. Do not connect to PostgreSQL directly. Use a decimal-safe money utility at input/display boundaries while preserving the existing API's decimal number payloads. Treat bootstrap reports as existing frontend-derived behavior, not server-validated calculations.

The 15 requested screens map to splash/auth, household onboarding, dashboard, expense/income entry, transaction list, goals and goal details, family members/invitations, reports, budgets, savings balance, and settings. The five-tab navigator exposes Home, Reports, a prominent Add Transaction action, Goals, and Family; authenticated screens require a restored session, and a household can be created during onboarding.

## 8. Mobile implementation status

The mobile app currently contains the Expo Router structure, dark forest-and-lime design tokens, shared UI components, and screens/workflows for authentication, household onboarding, a dashboard with monthly/yearly filtering, a cash-flow ring and pie-plus-ranked-list expense breakdown, income/expense/goal-contribution entry and editing, transaction search/filtering/details with client pagination, budgets with selectable spending periods, goals/contributions/details, custom categories, family and invitations, period-comparison reports and charts, savings balance, and settings. It registers `netwise://invitation/<id>` for invitation previews and uses the existing public preview/accept APIs.

The centralized API client enforces HTTPS, sends bearer tokens, validates bootstrap and invitation responses, handles API errors and clears local session state on `401`. TanStack Query caches bootstrap data; SecureStore holds the session token. Client-side reporting, totals, filters, and budget progress use bootstrap data and decimal-safe money helpers. The app does not connect to PostgreSQL.

TypeScript, lint, nine focused utility tests, Expo Doctor, and JavaScript bundle exports for web, iOS, and Android pass locally. The dashboard supports month/year selection with period-filtered income, expenses, remaining cash flow, category totals, and recent transactions. Reports calculate savings rate, goal progress, category budget tracking, and period/category comparisons from scoped bootstrap data. Goal contributions use the confirmed goal-linked transaction endpoint. The application has **not** been validated against a dedicated backend test database or on iOS/Android simulators/devices. Do not treat the current implementation as production-ready. Backend privacy/security findings below, store identifiers/credentials, release configuration, and end-to-end authorization tests remain blockers. Features with no backend support (receipts, persisted account balances, server-side reports, paging, month-specific budgets, and server-side transaction search/filter) are explicitly represented as unavailable or computed locally, not backed by invented routes.

## 9. Implementation roadmap

| Phase | Work | Status / exit criteria |
|---|---|---|
| 1. Audit | Inspect workspace, remote app/backend, schema, auth, business logic and design reference. | **Completed.** Backend/frontend source and schema inspected on GitHub; five visual references supplied in conversation. |
| 2. Mobile foundation | Create the isolated Expo/TypeScript project, theme, reusable UI and route structure. | **Implemented; visual refresh in progress.** Dark forest/lime palette, branded assets, shared native components, dashboard and report chart styling are in place. |
| 3. Auth and onboarding | Registration/login/recovery/logout, SecureStore persistence, household setup. | **Implemented against confirmed API contracts; not tested end-to-end.** No refresh-token API exists. |
| 4. Dashboard | Household/personal view, dashboard and cached bootstrap data. | **Implemented using bootstrap data; not backend/device validated.** No report endpoint exists. |
| 5. Transactions | Income/expenses, edits/deletes, filters and receipts. | **CRUD, local search/filter, client pagination, details, and immediate undo through the confirmed restore endpoint implemented.** Some web transaction metadata needs parity review; receipt upload is unsupported by the backend. |
| 6. Savings and budgets | Goals, contributions/history, balance, category limits and alerts. | **Goals, contributions, and budget UI/actions implemented.** Savings balance is goal contributions only; budget month is not persisted. |
| 7. Family and reports | Roster, invitations, permissions, analytics/date ranges. | **Roster/invitations and client-derived savings-rate, goal-progress, monthly-budget, period-comparison, and category charts implemented.** Backend authorization still needs targeted tests; no server report API. |
| 8. Settings | Profile, currency, notifications, privacy and security preferences. | **Profile, currency, dashboard widgets, custom categories, household settings, and notification-read state integrated.** Language/theme parity and some notification/security preferences remain. |
| 9. Integration and testing | Workflow, isolation, expiry, failure, iOS/Android, type, lint and automated tests. | **Incomplete.** Nine focused utility tests, TypeScript, lint, Expo Doctor, and web/iOS/Android bundle exports pass; dedicated backend integration and device workflows remain. |
| 10. Production builds | EAS profiles, signing/configuration, iOS and Android builds. | **Not started.** Requires app identifiers, credentials, store configuration, and validated release environment. |

### Production gates

1. Fix and test the bootstrap directory privacy issue and rotate any still-valid credentials exposed in the backend environment template before production integration.
2. Verify authentication, household isolation, transaction restore, and financial reconciliation against a dedicated test database.
3. Run iOS and Android simulator/device workflows, then configure app identifiers, signing, EAS profiles, and store credentials.
