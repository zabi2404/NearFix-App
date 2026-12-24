# NearFix mobile verification checklist

This is a development implementation aligned to the currently pushed NearFix web backend; not a production deployment. Do not use real identity documents, customer data or a production AWS environment for the FYP rehearsal.

| Mobile backlog module | Implementation evidence | Verification still required |
|---|---|---|
| Account bootstrap, OAuth, role routing, profile | Google redirect, ensureUser, session refresh, avatar, role preference | Native sign-in, session restore, sign-out, actual Cognito group claims |
| Provider application and verification | Test-only onboarding form + three image uploads; status, approved provider workspace, administrator review/correction | Synthetic application, document storage access, admin review, role/token refresh |
| Discovery and favourites | Real listing queries, approved/active filtering, service/area text search, availability, reviews, saved services and published content | Verify actual AppSync records and valid service-area matching; distance-based geolocation needs provider coordinates/backend feature |
| Booking and provider management | Request, proposal/approval, accept/decline/arrive/start/complete/cancel, conditional writes, chat, lists | Two-account cross-client development booking; stale proposal; unauthorized access tests |
| Availability and services | Provider edit profile, availability, listing create/edit/photo/visibility | Verify storage permissions, category management and status consistency |
| Reviews | Customer review after own completed booking, duplicate client check + stable ID, provider ratings | Live persistence and server-enforced eligibility/uniqueness |
| Notifications | In-app model unread/read, derived booking/message activity, admin account notice | Real notification records + event generation; OS push transport requires backend push infrastructure and native credentials |
| Support | Customer/provider support ticket creation and history; admin response/status | Own ticket access and admin-only response authorization |
| Admin | Dashboard counts, verification, users, providers, categories, listings, booking overview, support and audit | Admin-only access; mutation audit and private document access |
| Android/iOS configuration | Expo app identifiers, native deep-link scheme, EAS dev/preview profiles and config preflight | Build actual development app binary with designated backend; confirm final package identifiers before distribution |
| UI, errors, data sync | Screen-specific loading/error/empty, refresh, mutation safeguards, polling of booking/chat/notices | Device QA, accessibility, network interruptions and UI review |
| Backend authorization | Client role and participant guards + conditional updates, conservative selections | Shared server-side authorizations and validated mutations still required before release; no schema deployment performed |

## Live test sequence

1. Get the generated `amplify_outputs.json` from the **web development project root** or, for an Amplify-hosted backend, Amplify Console → development branch → Deployments → Deployed backend resources → Download outputs. Do not commit it, expose its contents in logs, or request AWS access keys. `npm run check:backend` prints only booleans for auth/data and registered native callbacks; `NEARFIX_REQUIRE_BACKEND=1` stops an unconfigured build. For EAS use a controlled file variable `NEARFIX_AMPLIFY_OUTPUTS_FILE` rather than tracking outputs in Git.
2. Build the native development app (`npx expo run:android` or `npx expo run:ios`) and launch with `npx expo start --dev-client`. Android/iOS JS export checks Metro bundling only; it is not a device binary, auth test, or deployment. Expo Go is not suitable for Amplify native Google redirect.
3. Use synthetic customer, provider, unrelated customer and admin identities. Verify Google login, callback, relaunch, sign-out, refresh groups, application approval and switching role. For synthetic document-only rehearsal explicitly set `NEARFIX_ENABLE_TEST_UPLOADS=1` before starting/building. Keep test-upload controls disabled outside the designated test backend until access policy changes are verified.
4. Customer and provider cross-platform booking: discover the same active service, create request, receive in provider account, propose new terms, customer permits/rejects them, provider accepts, starts/completes, customer receives updated status/reviews. Verify chat participants and support/audit visibility. Test the unrelated identity cannot read/write booking data.
5. No real payment or payout is implemented by the mobile app; completed booking totals are service values. Use actual payment integration only if required by supervisor and approved separately.
6. Confirm server-side ownership, private verification fields, attachment access and permitted state transitions before production. Current client checks do not authorize deployment.

## Static checks

`npm run typecheck`, `npm test`, `npx expo install --check`, `node scripts/check-api-contract.cjs ../NearFix`, and `npx expo export --platform android --platform ios`. Record results without claiming a native or live test was performed.
