# NearFix web audit and mobile parity plan

Reviewed the pushed web `main` at `9b8679c81deb2e7960a0788baea8187a92883681` and mobile base `cb0e36495c773e79a2089977e297814750ea3d76`. Static source review, not live AWS verification. The mobile base has login UI only; the web is considerably further developed.

## Shared architecture

- Web: React + Vite, TypeScript, React Router, TanStack Query, Tailwind. Mobile: Expo SDK 57, NativeWind, Expo Router.
- One AWS Amplify Gen 2 deployment in the web repo. Cognito Google federated auth with `CUSTOMER`, `PROVIDER`, `ADMIN` groups, a pre-token Lambda and `ensureUser` on first login. The profile's `activeRole` is a workspace preference rather than an authorization claim. There is no separate mobile auth/database.
- AppSync/DynamoDB records: NearFixUser, ProviderApplication, NearFixProvider, ProviderService, Category, Favourite, Booking, BookingMessage, Reviews, Notification, Support, Warning, AdminAuditLog, Coupon, AdminContent/PublishedContent.
- S3 for profile, verification, service, booking and content images. A mobile API selection must not pull identity documents or another account's private fields.
- Web declares native OAuth callback/logout URLs. `amplify_outputs.json` is ignored, so live integration is pending deployed client config.

## Feature inventory / next iterations

| Module | Web source evidence | Mobile foundation |
|---|---|---|
| Sign-in/profile | `src/data/userServices.ts`, `src/ProtectedRoute.tsx`, `amplify/functions/ensureUser/handler.ts` | Google and bootstrap, role guard, name edit; native live testing pending |
| Discovery and favourites | `src/data/CUSTOMER/CustomerServices.ts`, `src/pages/Customer/ServiceListingDetailPage.tsx` | Active/approved services, search/availability, save/unsave |
| Booking | `src/data/BOOKING/BookingServices.ts`, `src/pages/Common/Booking.tsx` | Request, participant booking actions, change proposal approval, customer/provider/admin views; photo uploads later |
| Negotiation and chat | Booking proposal fields, `BookingMessage`, `src/pages/Common/ChatPage.tsx` | Mobile proposal/approval, lifecycle and booking-scoped chat UI; shared backend hardening pending |
| Providers | `src/data/PROVIDER/ProviderServices.ts`, `src/pages/Provider/*`, custom provider profile Lambda | Profile, availability, listing create/edit/photo/visibility; application documents gated for synthetic test backend |
| Support, notifications, reviews | `src/data/SUPPORT`, `src/data/NOTIFICATION`, reviews model | In-app notifications, customer review, provider reviews, support and admin response added |
| Admin | `src/data/ADMIN`, role-gated routing, audit Lambda, admin content publishing | Mobile overview, applications, users/providers, categories/listings, support, audit, bookings and targeted account notices; advanced marketing/payment workflows remain on web |

## Release readiness

Complete a private authorization review before real-user deployment, verify least-privilege API selections and enforce state changes and identity checks server-side. Test with separate customer, provider and admin accounts. Use synthetic test data only. Native OAuth and backend integration still require the deployed client configuration.

## Order of completion

1. Foundation and actual backend config, build + device login check.
2. Complete the shared backend authorization review and test with two unrelated users, a provider and admin.
3. Implement mobile booking negotiation/acceptance/lifecycle and chat with the trusted API; then provider listing and onboarding.
4. Notifications, reviews, support, demo fixture and platform QA. Prioritize end-to-end customer/provider booking first; keep admin-web parity and stretch features separate.

References: [Expo SDK 57](https://docs.expo.dev/versions/v57.0.0/), [Expo protected routes](https://docs.expo.dev/router/advanced/protected/), [Amplify React Native quickstart](https://docs.amplify.aws/react-native/start/quickstart/).
