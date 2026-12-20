# NetWise Mobile

Expo + React Native + TypeScript + Expo Router client for the existing Nestwise REST API. The mobile app is isolated from the web frontend and communicates only over HTTPS.

## Run locally

```sh
npm install
cp .env.example .env
npm start
```

Set `EXPO_PUBLIC_API_URL` to the confirmed API origin if it differs from the current host. This value is public configuration, not a credential. Never add a database URL or private key to the app.

## Available integrations

Authentication, session persistence in Expo SecureStore, bootstrap data, transactions, household creation/update/deletion and invitations, budgets, savings goals/contributions, custom categories, dashboard layout preferences, account preferences, and notification-read state use routes confirmed in the existing backend. The API returns all bootstrap records; search, filters, charts, and summaries are computed on device.

The app registers the `netwise://` scheme for invitation-preview links at `netwise://invitation/<id>`. The current backend emails web invitation links; it does not yet direct those links to the mobile deep link.

## Known backend limits

- The API has no general savings account balance, receipt upload, server report, pagination, or server-side transaction search/filter endpoint. The Savings Balance screen therefore reports goal contributions, not a bank-account balance.
- Contribution creation is a linked `goal_contribution` transaction; reports must not count it as income or add it twice to goal contribution records.
- Budgets are category limits without a persisted month. The app shows current-month spending against the existing category limit.
- The backend currently returns a global `knownAccounts` directory from bootstrap and the public backend environment template contains credential-shaped PostgreSQL configuration. These backend security issues are documented in `../NETWISE_MOBILE_ARCHITECTURE.md`; remediate and rotate exposed credentials before production release.
- The mobile theme follows the five supplied reference images: dark forest surfaces, lime highlight surfaces and actions, rounded cards, and high-contrast finance summaries. The reference images are not copied into the app assets.
- The web feature inventory and mobile parity status are tracked in [NETWISE_MOBILE_FEATURE_CHECKLIST.md](../NETWISE_MOBILE_FEATURE_CHECKLIST.md).

## Validation and release

`npm run typecheck`, `npm run lint`, and `npm test` validate the app and financial selectors. Backend integration tests need a dedicated `TEST_DATABASE_URL`; never point them at production data. EAS build profiles are included, but iOS/Android identifiers, signing credentials, store accounts, and final brand confirmation are still required for production builds.
