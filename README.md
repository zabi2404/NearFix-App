# NearFix mobile

Expo SDK 57 / React Native / TypeScript mobile client for the NearFix final-year project. Uses the same AWS Amplify Gen 2 backend as [NearFix web](https://github.com/abdullah00j/NearFix) (Cognito, AppSync, DynamoDB and S3). Do not create a separate backend for mobile.

## Local setup

1. Install the project's dependencies with `npm ci`.
2. Copy the **generated client configuration** `amplify_outputs.json` from the running NearFix web backend into this repository root. It is intentionally ignored by Git. Do not copy AWS access keys, OAuth client secrets, `.aws` files or user data. The shared backend already declares `nearfixapp://callback/` and `nearfixapp://signout/`; confirm these are deployed and the app client allows them.
3. Native authentication uses Amplify's native browser module; use a development build (not Expo Go): `npx expo run:android` or `npx expo run:ios` on a suitable machine, then `npx expo start --dev-client`. For a UI-only web check run `npm run web`; Amplify React Native web support is not guaranteed. Without the outputs file, the app shows its configuration requirement instead of pretending to log in.
4. Use only test users and a designated development backend when testing booking or profile writes. `npm run check:backend` validates config/callback presence without printing the file. Set `NEARFIX_REQUIRE_BACKEND=1` for a configured build; identity and booking attachment rehearsal additionally requires `NEARFIX_ENABLE_TEST_UPLOADS=1` and synthetic documents only.

## Checks

- `npx tsc --noEmit`
- `npm test`
- `npx expo export --platform android` (bundle check, not a device or live backend test)

## Mobile foundation and booking workflows

- Google OIDC redirect, session restoration, user bootstrap using `ensureUser`, role selection constrained by Cognito groups and protected Expo Router workspace.
- Customer discovery of approved active service listings with area/category search, availability filter, saved services, and request form using the web booking schema.
- Customer/provider booking list, provider availability via `updateMyProviderProfile`, admin read-only booking view and profile display/name editing.
- Loading, error, empty, retry, mutation pending and unconfigured-backend states.

- Booking details and role-specific negotiation: propose date, location and price, customer approval/rejection, provider acceptance/decline/arrival/start/completion, customer cancellation, and a booking-scoped conversation with refresh.
- Provider business profile editing and service-listing creation/edit/hide/publish. Customer-side provider application status (verification document submission remains on web).
- Conditional booking and listing writes detect stale records; role/participant checks run in the mobile client before writes. These are **development controls**, not a substitute for enforcing authorization and business rules in the shared backend.

- Provider application workflow with synthetic-test gated verification photo submission and admin verification; provider reviews, service photos, avatar uploads, booking attachments in the designated synthetic test environment, and customer/provider role switching constrained by Cognito claims.
- Completed-booking reviews, in-app notifications and booking/message activity, support tickets, administrator application/user/provider/category/listing management and support response/audit views. Provider and admin dashboard totals are booking values, not payment records.
- App identifiers and EAS development/preview setup, and strict backend preflight checks.

The implemented core modules require a live development backend and actual native device QA. OS push transport, production authorization hardening, distance-based proximity, actual payment processing, and advanced web-only admin workflows are not represented as completed. Do not enable identity/booking-document uploads for real users before server privacy authorization is verified. See [release readiness](docs/release-readiness.md) and the [web architecture and parity plan](docs/mobile-parity.md).

## Sources of truth

The web backend's `amplify/data/resource.ts` is authoritative. The mobile client selects only needed fields for the shared API, avoiding private verification documents. Any schema change must update and test both clients. No backend deploy is performed by this repository.
