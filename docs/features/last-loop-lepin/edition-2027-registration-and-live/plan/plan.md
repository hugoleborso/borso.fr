# Plan — Runners register, pay and follow the 2027 edition on one site

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible: the plan either named the risk and we missed mitigating it, didn't name the risk at all (planning gap), or named it correctly and the defect comes from elsewhere.

Goal: one site carries the whole 2027 season of `apps/last-loop-lepin`, from Google sign-in to the shotgun, the transfer payment, the waiver, the push alerts and the live with stations. Smallest change that meets it: eight slices, each leaving the app building and its tests green, run one after another in the same checkout. ADRs: [ADR-2026-12-11T1737](../../../../adr/2026-12-11T1737-last-loop-lepin-signs-in-with-google-identity-services.md), [ADR-2026-12-11T1738](../../../../adr/2026-12-11T1738-last-loop-lepin-organisers-sign-in-with-google-only.md), [ADR-2026-12-11T1739](../../../../adr/2026-12-11T1739-web-push-adapter-moves-to-the-shared-package.md), [ADR-2026-12-11T1740](../../../../adr/2026-12-11T1740-last-loop-lepin-bibs-are-paid-by-transfer-behind-a-payment-method-seam.md).

## Facts this plan rests on

Each was measured this session on branch `claude/festive-feynman-ga6014` at `5202e94a6`.

- The workspace is `@borso-app/last-loop-lepin`: Hono on Lambda, Drizzle on Aurora DSQL, React 19 with TanStack Query, Leaflet 1.9.4, i18next fr and en, no router library (`site/src/routes/route.core.ts`).
- Base gates pass: `build` succeeds, `test:core` 76 files and 866 tests, `test:e2e` 28 files and 163 tests.
- `test:core` runs `*.core|utils|adapter|schema.test.ts`, `cdk/test`, `site/**` and `domain/**`. Every other `api/src/**/*.test.ts` and `test/**/*.test.ts` runs in `back-e2e` on local Postgres (`vitest.config.ts`).
- DSQL rules that shape every table below (`docs/knowledge/dsql-postgres-compat-gaps.md`): no foreign key, no partial or synchronous secondary index, one DDL per statement, an added column carries no `NOT NULL` or `DEFAULT`, no `jsonb`. Uniqueness that two concurrent writers could break is held by a primary key, as `runner_bib_claims` and `loop_punch_claims` do.
- `migrations.audit.test.ts` refuses `DEFAULT now()` outside its allow list, so business times are written by the service.
- Previews already receive `ALLOW_TEST_SEED=1` (`infra/cdk/src/internal/stage-wiring.utils.ts:16`), and the preview schema is cloned from prod minus a table block list (`cdk/lib/stack.ts` `SECRET_TABLES`).
- pragma keeps its VAPID key pair in a `vapid_key_pair` table generated on first use (`apps/pragma/api/src/notifications/notifications.service.ts:65-72`), and runs a scheduled job through `aws-cdk-lib/aws-scheduler` invoking the API Lambda with a `{ job }` payload (`apps/pragma/cdk/lib/stack.ts:165`, `apps/pragma/api/src/main.ts:35`).
- The talos and pragma `web-push.adapter.ts` differ in three points: the target's key field names, the return shape (`PushDelivery` string against `{ delivery, statusCode }`), and pragma's 3 s socket timeout. `scripts/quality/check-shared-package-admission.ts` passes today.
- The canvas's Topo basemap was drawn from Terrarium DEM tiles. The local tile `gpx/tiles/15_16909_11715.png` is byte-identical to `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/15/16909/11715.png` (measured with `cmp`).
- IGN WMTS GetCapabilities at `data.geopf.fr/wmts` answers 200. It lists `GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2` (png) and `ORTHOIMAGERY.ORTHOPHOTOS` (jpeg), carries no per-layer attribution element, and names its provider `IGN`. The attribution text is therefore `© IGN`, as on the canvas.
- No CloudFront content security policy is set by `infra/cdk` (`rg -i content-security infra/cdk/src` prints nothing), so the Google script, Google Fonts and IGN tiles load without a header change.
- The spec's citation `RunnerProfilePage.tsx:236` is stale. The file has 154 lines and reads the current edition at line 40.

## Data shape

Named before any code. Tables are new unless marked. Every time column is `timestamptz`, written by the service.

| Table | Primary key | Columns | Slice |
|---|---|---|---|
| `accounts` | `id` (Google `sub`) | `email`, `display_name`, `birth_date` (text `YYYY-MM-DD`, null), `emergency_contact_name`, `emergency_contact_phone`, `phone`, `licence_or_pps_number` (all null), `created_at`, `updated_at` | 3 |
| `account_sessions` | `id` (32 random bytes, hex) | `account_id`, `expires_at`, `created_at` | 3 |
| `admin_credentials`, `auth_attempts`, `admin_sessions` | dropped | none | 3 |
| `edition_settings` | `edition_slug` | `organiser_emails` (JSON text), `shotgun_opens_at` (null), `solo_seats` (50), `relay_seats` (0), `relay_team_size` (4), `price_cents` (null), `payee_iban`, `wero_handle`, `whatsapp_url` (null), `requires_licence_or_pps` (false), `stations` (JSON text, `[]`), `updated_at`, `updated_by_account_id` | 3 creates it with `organiser_emails`; 4 reads the rest |
| `edition_participant_claims` | `(edition_slug, account_id)` | `role` (`solo` / `relay-captain` / `relay-member`), `shotgun_request_id`, `team_id` (null) | 4 |
| `shotgun_requests` | `id` (uuid) | `edition_slug`, `account_id`, `kind`, `team_id`, `requested_at`, `holding_since` (null), `expired_at` (null), `withdrawn_at` (null), `payment_method` (`transfer`), `payment_reference`, `payment_status` (`unpaid` / `declared` / `paid` / `refunded`), `transfer_declared_at`, `paid_at`, `paid_by_account_id`, `refunded_at`, `refunded_by_account_id`, `runner_slug` (null until confirmed) | 4 |
| `payment_reference_claims` | `reference` | `shotgun_request_id` | 4 |
| `teams` | `id` (uuid) | `edition_slug`, `name`, `captain_account_id`, `created_at` | 4 |
| `team_members` | `(team_id, slot_index)` | `account_id`, `joined_at` | 4 |
| `waiver_acceptances` | `(edition_slug, account_id)` | `text_version`, `text_sha256`, `accepted_at` | 4 |
| `runners` (changed) | unchanged | adds nullable `kind`, `account_id`, `team_id` | 4 |
| `loop_punches` (changed) | unchanged | adds nullable `recorded_by_account_id` (3), `ran_by_account_id` (7) | 3, 7 |
| `push_subscriptions` | `device_id` | `endpoint`, `p256dh`, `auth`, `account_id` (null), `wants_shotgun_opening`, `created_at` | 6 |
| `follows` | `(edition_slug, device_id, runner_slug)` | `created_at` | 6 |
| `notification_deliveries` | `(kind, subject_key)` | `sent_at` | 6 |
| `vapid_key_pair` | `id` (1) | `public_key`, `private_key` | 6 |
| `station_passages` | `(edition_slug, runner_slug, loop_index, station_id)` | `passed_at`, `source`, `recorded_by_account_id`, `created_at` | 7 |

```ts
type RegistrationKind = 'solo' | 'relay';
type PaymentStatus = 'unpaid' | 'declared' | 'paid' | 'refunded';
type SeatStatus = 'waitlisted' | 'holding' | 'confirmed' | 'expired' | 'withdrawn' | 'refunded';
interface Station { id: string; name: string; distanceMeters: number }
interface SeatAllocation { requestId: string; status: SeatStatus; rank: number; deadline: string | null }
interface PaymentInstructions { amountCents: number; iban: string; reference: string; weroHandle: string | null; deadline: string }
type PushKind = 'shotgun-opened' | 'seat-won' | 'payment-reminder' | 'bib-confirmed' | 'station-passage' | 'loop-finished';
type PassageSource = 'volunteer' | 'qr' | 'nfc' | 'gps' | 'admin';
```

`edition_settings` is a 1:1 table rather than eleven columns added to `editions`. Added columns could carry no `NOT NULL` or `DEFAULT` on DSQL, and a separate table lets the preview clone nullify the IBAN and Wero number in one place. It is still part of the edition, as the spec's records table says.

## Slices

Run in this order. Each agent owns only its listed files, reads `../spec/spec.md`, this plan and the canvas boards named, and finishes with `pnpm --filter @borso-app/last-loop-lepin build`, `test:core` and `test:e2e` green (slice 1 also runs the talos and pragma suites). Every new `apps/` file is marked `// @FollowsBlueprint <id>` after `scripts/reports.sh blueprints`. Every brief carries `scripts/kaizen.sh log --from <slice-id> --where "<command, URL or file:line>" "<what it saw>"`. Paths below are relative to `apps/last-loop-lepin/` unless they start with `packages/`, `apps/` or `docs/`.

### S1 `shared-web-push`, one Web Push adapter for talos, pragma and last-loop-lepin

ADR-2026-12-11T1739. Behaviour of talos and pragma stays identical.

Owns:
- `packages/shared/notifications/web-push.adapter.ts`, `web-push.adapter.test.ts`, `web-push.core.ts`, `web-push.core.test.ts` (new);
- `packages/shared/package.json` (export `./notifications/web-push`, dependency `web-push`, dev dependency `@types/web-push`);
- `apps/talos/api/src/push/web-push.adapter.ts` and its test (deleted), `apps/talos/api/src/push/push.core.ts`, `push.core.test.ts`, `push.service.ts`, `push.service.test.ts`, `apps/talos/package.json`;
- `apps/pragma/api/src/notifications/web-push.adapter.ts` and its test (deleted), `notifications.core.ts`, `notifications.core.test.ts`, `notifications.service.ts`, `apps/pragma/package.json`;
- `apps/talos/api/src/push/push.controller.test.ts`, `apps/talos/api/src/notify/notify.controller.test.ts`, `apps/pragma/test/push-utils.ts` (they spy on `webPush.sendNotification` today);
- `pnpm-lock.yaml`.

Shape: `deliverWebPush(target: { endpoint; p256dh; auth }, payload, { vapidKeys, subject, urgency?, timeoutMilliseconds?, sender? }): Promise<{ delivery: 'delivered' | 'expired' | 'failed'; statusCode: number | null }>`, plus `generateVapidKeyPair()` and `classifyPushFailure`. talos maps its `publicKey`/`authenticationSecret` fields and reads `.delivery`. A package keeps `web-push` in its own `package.json` only if it still imports it. The three test files above stop spying on the `web-push` module object and inject a `sender` instead, because the app's `web-push` and the shared package's copy are not guaranteed to be the same module instance.

### S2 `topo-look`, the canvas's day and night look, fonts and basemaps

Boards: Système de design · Topo, Logo 3L, Accueil, Live, every Nuit board. No server change.

Owns:
- `site/src/styles/tokens.css` (day palette from the canvas: ink `#22281C`, paper `#F0ECE2`, card `#FBF9F3`, rust `#A8572F`, forest `#3D4F2E`, moss, sky, muted, lake, contour minor and major; night values under `@media (prefers-color-scheme: dark)` (Q.O.D. 11, 2026-12-12); the existing semantic names `bg`, `ink`, `accent`… re-pointed so every current screen re-colours without edits);
- `site/index.html` (Google Fonts link for Big Shoulders, Fraunces, IBM Plex Mono, Instrument Sans, the same mechanism as `apps/borso-fr/site/index.html`; one `theme-color` meta per system theme);
- no theme store, palette helper or toggle: the system theme drives the palette in CSS alone (Q.O.D. 11, 2026-12-12, replacing the stored-times store and the toggle);
- `site/src/components/organisms/CourseMap.tsx`, `course-map.utils.ts`, `course-map.utils.test.ts`, `site/src/components/organisms/basemap.utils.ts`, `basemap.utils.test.ts`, `site/src/components/organisms/BasemapSwitcher.tsx` (new);
- `site/src/assets/lepin-contours.json` (new, generated), `scripts/contours/generate-contours.setup.ts`, `scripts/contours/contours.utils.ts`, `contours.utils.test.ts` (new; marching squares ported from the canvas generator `topo.py`, reading Terrarium tiles at zoom 15, x 16909–16914, y 11715–11722, writing lat/lng polylines for minor and major levels);
- `site/src/i18n/fr.json`, `en.json` (basemap labels).

The night palette holds while the device's system theme is dark, and follows it live with no reload.

### S3 `google-accounts`, Google sign-in for everyone, organisers by email, the PIN removed

ADR-2026-12-11T1737 and ADR-2026-12-11T1738. Boards: Créer un compte, Mon compte (header and sign-out only), Admin (signed-out state).

Owns:
- `api/src/auth/` entirely: `auth.schema.ts` (`accountsTable`, `accountSessionsTable`, `googleSignInInputSchema`), `auth.core.ts` (`isOrganiser(email, organiserEmails, bootstrapEmails)`, origin check kept), `auth.repository.ts`, `auth.service.ts`, `auth.controller.ts` (`POST /api/auth/google`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/config`), `auth.middleware.ts` (`requireAccount`, `requireOrganiser`, both setting `accountId` on the context), `google-identity.adapter.ts` (`@DependsOnExternal google-auth-library`, `verifyIdToken` checking `aud`, `iss`, `exp`, `email_verified`), `auth.environment.ts` (`GOOGLE_CLIENT_ID`, `ORGANISER_BOOTSTRAP_EMAILS`), their tests, `INVARIANTS.md`;
- `api/src/edition/edition-settings.schema.ts`, `edition-settings.repository.ts` and test (new; the table with `organiser_emails` read by `auth.core`);
- `api/src/edition/edition.controller.ts`, `api/src/runner/runner.controller.ts`, `api/src/punch/punch.controller.ts`, `api/src/media/media.controller.ts` (swap `requireAdminSession` for `requireOrganiser`), `api/src/punch/punch.schema.ts`, `punch.repository.ts`, `punch.service.ts` (`recorded_by_account_id` on admin writes);
- `api/src/__test/test-seed.controller.ts`, `test-seed.service.ts`, `test-seed.schema.ts` and tests (`POST /api/__test/sign-in { subject, email, displayName }` minting a session without Google, behind `ALLOW_TEST_SEED`; the rate-limit reset route goes);
- `api/src/database/schema.ts`, `api/src/database/migrations/0005_*.sql` and its `meta/` snapshot and journal (generated by `pnpm db:generate`, then edited to `DROP TABLE IF EXISTS` the three PIN tables), `migrations.audit.test.ts` (allow list);
- `cdk/lib/stack.ts`, `cdk/bin/cdk.ts`, `cdk/test/stack.test.ts` (`GOOGLE_CLIENT_ID` and `ORGANISER_BOOTSTRAP_EMAILS` from CDK context per stage; secret-table lists updated, see risk register);
- `test/database-utils.ts`, `test/dev-database.setup.ts`, `test/fixtures.ts`;
- `site/src/lib/google-identity.adapter.ts` (loads `accounts.google.com/gsi/client`, renders the button), `site/src/lib/queries/auth.ts`, `site/src/components/organisms/GoogleSignInButton.tsx`, `TestSignInForm.tsx` (shown only when `/api/auth/config` says `testSignIn: true`), `AccountMenu.tsx` (new); `AdminLoginForm.tsx`, `admin-login.core.ts` and test (deleted); `site/src/routes/AccountPage.tsx` (new), `site/src/routes/route.core.ts` and test (`/compte`), `site/src/App.tsx`, `site/src/routes/AdminPage.tsx`, `site/src/i18n/fr.json`, `en.json`;
- `apps/last-loop-lepin/package.json`, `pnpm-lock.yaml` (`google-auth-library`);
- `VOCABULARY.md` (Account, Account session, Organiser replace Admin session);
- `docs/operator-backlog/last-loop-lepin-google-oauth-client.md` (create the OAuth client on Google Cloud, list `https://last-loop-lepin.borso.fr` and `http://localhost:5173` as origins, set the client id in `cdk.json` context and the first organiser emails in the repository variable `LAST_LOOP_LEPIN_ORGANISER_EMAILS`).

Session TTL is 30 days, since a runner must already be signed in when the shotgun opens. The organiser role is re-read at every request, so removing an email takes effect at once.

### S4 `registration-backend`, edition settings, shotgun, teams, waiver and the payment seam

ADR-2026-12-11T1740. Q.O.D. rows 1, 2, 3, 4 and 7. Server only, so the site keeps working on the old screens.

Owns:
- `domain/seat-allocation.core.ts` and test (pure fold, below), `domain/payment-reference.core.ts` and test (`3L-` plus 4 characters from an alphabet without `0 O 1 I`), `domain/bib-label.core.ts` and test (`#17`, `R3`), `domain/registration-limits.core.ts` and test (deadline 72 h, reminder 24 h, relay bib offset), `domain/amount-due.core.ts` and test (one function, see open question 1);
- `api/src/registration/` (new slice): `registration.schema.ts`, `registration.types.ts`, `registration.core.ts`, `registration.repository.ts`, `registration.service.ts`, `registration.controller.ts` (runner routes: `PUT /api/me/profile`, `POST /api/shotgun-requests`, `GET /api/me/registration`, `POST /api/me/registration/transfer-declared`, `POST /api/me/registration/withdraw`, `GET /api/teams/:code`, `POST /api/teams/:code/members`, `POST /api/me/waiver`), `admin-registration.controller.ts` (`GET /api/admin/registrations`, `POST .../:id/paid`, `.../:id/refunded`, `.../:id/withdrawn`), `payment-method.core.ts` (the seam: `transfer` returns `PaymentInstructions`; nothing else reads provider fields), `waiver-text.core.ts` (versioned text, its SHA-256 computed at load), `registration-sweep.service.ts` (writes `holding_since` and `expired_at`; called by S6's schedule), all tests, `INVARIANTS.md`;
- `api/src/edition/edition-settings.schema.ts`, `edition-settings.repository.ts`, `edition-settings.service.ts`, `edition-settings.controller.ts` and tests (`GET`/`PUT /api/admin/editions/:slug/settings`; public `GET /api/editions/:slug/registration` without IBAN or Wero);
- `api/src/runner/runner.schema.ts`, `runner.repository.ts`, `runner.service.ts` and tests (runner created at confirmation with the lowest free bib through `runner_bib_claims`; relay bibs start at the relay offset);
- `api/src/app.ts`, `api/src/database/schema.ts`, `migrations/0006_*.sql` and meta, `migrations.audit.test.ts`;
- `api/src/__test/test-seed.*` (a `registration-open` fixture);
- `cdk/lib/stack.ts`, `cdk/test/stack.test.ts` (block lists and nullified columns);
- `test/race-scenarios/shotgun-2027.test.ts` (new e2e: 100 concurrent clicks on local Postgres, ranks follow `requested_at, id`), `test/burst/shotgun-burst.ts` (new script: 500 test sign-ins then 500 concurrent clicks against a preview URL);
- `VOCABULARY.md` (Shotgun request, Seat, Waitlist, Payment reference, Team, Waiver).

`seat-allocation.core.ts`, `allocateSeats(requests, seats: { solo; relay }, now)`:
1. Withdrawn, refunded and expired requests hold nothing.
2. Paid requests are confirmed and always hold a seat, even past the seat count.
3. The remaining seats go to the other requests in `requested_at, id` order, per kind. Those are holding, the rest are waitlisted with their rank.
4. A holding request's deadline is `holding_since + 72 h`, or `now + 72 h` while `holding_since` is still null.

`selectSweepActions(allocation, rows, now)` returns which rows get `holding_since = now`, which get `expired_at = now` (holding, unpaid, deadline passed), and which pushes are due. Expiry is written, not derived. A derived expiry would make a seat-count increase hand a waitlisted runner a deadline already in the past. The click route sets `holding_since` in the same request when the new row ranks inside the seats.

One person takes one place per edition: `edition_participant_claims` is written in the click's or the join's transaction, so a second click or a solo click after joining a team fails on the primary key. A team join takes the lowest free `slot_index` up to `relay_team_size`, retrying the next slot on a conflict.

A request is confirmed when an organiser marks it paid. Marking an expired request paid is refused with `seat-expired`, which the admin shows next to a refund action. A relay team's completeness (members and their waivers out of `relay_team_size`) is shown in the admin and on the team screen, and does not gate confirmation (risk register).

### S5 `registration-screens`, the runner's path and the organisers' config and registrations

Boards: Accueil, Créer un compte, Shotgun, Shotgun · relais, Paiement, Confirmation, Mon compte, Équipe relais, Admin config, Accueil desktop, Compte desktop.

Owns:
- `site/src/routes/route.core.ts` and test (`/shotgun`, `/paiement`, `/compte`, `/e/:code`), `site/src/App.tsx`;
- `site/src/routes/ShotgunPage.tsx`, `PaymentPage.tsx`, `ConfirmationPage.tsx`, `TeamPage.tsx`, `TeamJoinPage.tsx` (new), `AccountPage.tsx`, `SpectatorPage.tsx` (the shotgun card with countdown before opening);
- `site/src/components/organisms/ShotgunCard.tsx`, `ShotgunForm.tsx`, `PaymentInstructionsCard.tsx`, `CopyRow.tsx` (molecule), `TeamRoster.tsx`, `RegistrationSettingsForm.tsx`, `StationListEditor.tsx`, `OrganiserListEditor.tsx`, `RegistrationsPanel.tsx` (new) with `shotgun-card.core.ts`, `registration-status.core.ts`, `registrations-panel.core.ts`, `station-list.utils.ts`, `calendar-file.utils.ts` (the `.ics` of the race) and their tests;
- `site/src/components/organisms/admin-tabs.core.ts` and test, `AdminPage.tsx` (tabs Config and Inscriptions);
- `site/src/lib/queries/registration.ts`, `site/src/lib/queries/edition-settings.ts`, `site/src/lib/race.types.ts`;
- `site/src/i18n/fr.json`, `en.json`.

The canvas has no board for the registrations list. `RegistrationsPanel` follows the Admin grille board's look: one row per request with rank, name, kind, status, reference, "virement envoyé" date, and the Payé, Remboursé and Retirer actions.

### S6 `push`, Web Push for runners and followers, and the registration schedule

ADR-2026-12-11T1739. Q.O.D. row 10. Boards: Accueil (M'alerter), Live suivre (bell and star).

Owns:
- `api/src/notifications/` (new slice): `notifications.schema.ts` (`push_subscriptions`, `follows`, `notification_deliveries`, `vapid_key_pair`), `notifications.core.ts` (payload per `PushKind`, French and English text keyed by the device's locale sent at subscribe), `notifications.repository.ts`, `notifications.service.ts` (`notifyAccount`, `notifyFollowers`, `notifyShotgunOpening`; delete a subscription on an `expired` outcome; record `push_sent` and `push_failed` with delay), `notifications.controller.ts` (`GET /api/push/public-key`, `PUT /api/push/subscriptions/:deviceId`, `DELETE` same, `PUT`/`DELETE /api/follows/:edition/:runner`), tests, `INVARIANTS.md`;
- `api/src/registration/registration-sweep.service.ts` (adds the pushes: opening, seat won, reminder 24 h before the deadline, each deduplicated by a `notification_deliveries` row inserted before the send), `registration.service.ts` (push `bib-confirmed` when marked paid);
- `api/src/main.ts`, `api/src/helpers/lambda-event/lambda-event.core.ts` and test (new; `{ job: 'registration-sweep' }`);
- `cdk/lib/stack.ts`, `cdk/test/stack.test.ts` (one `Schedule`, `rate(1 minute)`, invoking the API Lambda, `retryAttempts: 0`);
- `api/src/app.ts`, `api/src/database/schema.ts`, `migrations/0007_*.sql` and meta, `migrations.audit.test.ts`;
- `site/public/sw.js`, `site/public/manifest.webmanifest`, `site/public/icons/` (192 and 512 px from the Logo 3L board), `site/index.html` (manifest link);
- `site/src/lib/push-subscription.adapter.ts` and test, `site/src/lib/device-id.utils.ts` and test, `site/src/lib/queries/push.ts`, `site/src/components/molecules/PushBell.tsx`, `HomeScreenHint.tsx`, `site/src/components/organisms/push-permission.core.ts` and test (`'unsupported' | 'needs-home-screen' | 'ask' | 'granted' | 'denied'` from the user agent, `standalone` and `Notification.permission`);
- `site/src/components/organisms/ShotgunCard.tsx` (M'alerter), `site/src/i18n/fr.json`, `en.json`;
- `apps/last-loop-lepin/package.json`, `pnpm-lock.yaml` (nothing new: `web-push` arrives through `@borso/shared`).

The VAPID pair is generated on first use and kept in `vapid_key_pair`, as pragma does. That removes the secret the ADR expected, and needs no operator task. The sweep returns at once when no edition has `shotgun_opens_at` set and is not finished.

### S7 `race-day-backend`, stations, passages, guarded self-punch and the punch screens

Q.O.D. rows 8, 9 and 14. Boards: Admin grille, Admin clavier, Pointage.

Owns:
- `domain/station-passage.core.ts` and test (order passages by loop then station distance; next station; position along the GPX at a station's distance);
- `api/src/passage/` (new slice): `passage.schema.ts`, `passage.repository.ts`, `passage.service.ts` (record, delete, push `station-passage` to followers), `passage.controller.ts` (`GET /api/editions/:slug/passages`, `POST`/`DELETE /api/admin/passages`), tests, `INVARIANTS.md`;
- `api/src/punch/self-punch.controller.ts` (now behind `requireAccount`), `punch.core.ts` (`selectSelfPunchAuthority(account, runner, teamMemberIds, isOrganiser)`), `punch.schema.ts` (`ranByAccountId` for a relay), `punch.service.ts` (push `loop-finished` to followers; `self_punch_refused` event), `punch.repository.ts`, their tests, `INVARIANTS.md`;
- `api/src/ranking/ranking.core.ts`, `ranking.service.ts`, `ranking.types.ts` and tests (separate relay ranking; current relay runner's name; DNS for a confirmed runner with no punch after loop 1);
- `api/src/app.ts`, `api/src/database/schema.ts`, `migrations/0008_*.sql` and meta;
- `site/src/components/organisms/PunchPanel.tsx`, `punch-panel.core.ts` and test (Grille and Clavier toggle; keypad by bib), `BibKeypad.tsx`, `bib-keypad.core.ts` and test (new), `CorrectionPanel.tsx`, `correction-panel.core.ts` and test (wire `PUT /api/admin/punches/:id`), `SelfPunchModal.tsx`, `self-punch.core.ts` and test (relay: pick who ran), `site/src/lib/queries/punches.ts`, `site/src/lib/queries/passages.ts` (new);
- `site/src/i18n/fr.json`, `en.json`, `VOCABULARY.md` (Station, Station passage).

Capture of passages stays an organiser action from the admin (`source: 'admin'`) until the other session decides the method. The `source` column already takes the other values.

### S8 `live-and-archives`, the live, the runner sheet and the archives on the canvas

Q.O.D. rows 11, 12 and 13. Boards: Live carte, coureurs, fil, suivre, relais; Fiche coureur with DNF and DNS; Archives; 404; Live desktop; every Nuit board.

Owns:
- `site/src/routes/SpectatorPage.tsx`, `RunnerProfilePage.tsx`, `runner-profile.core.ts` and test, `ArchivesPage.tsx`, `NotFoundPage.tsx`, `route.core.ts` and test (`/r/:edition/:slug`; `/r/:slug` keeps reading the current edition);
- `site/src/components/organisms/LiveTabs.tsx`, `LiveFeed.tsx`, `live-feed.core.ts` and test, `RunnerList.tsx`, `FollowStar.tsx`, `RelayRanking.tsx`, `StationTimeline.tsx`, `runner-splits.core.ts` and test (new), `Leaderboard.tsx`, `leaderboard.utils.ts` and test, `CourseMap.tsx`, `course-map-markers.core.ts` and test (stations and passage-based positions), `ElevationProfile.tsx`, `elevation-pastilles.core.ts` and test, `ArchivedEditionCard.tsx`, `StartedEditionCard.tsx`, `UpcomingEditionCard.tsx`;
- `api/src/ranking/ranking.controller.ts` and test (archived edition top 5 by slug), `api/src/runner/runner.controller.ts` and test (runner by edition and slug, public);
- `site/src/lib/queries/standings.ts`, `runners.ts`, `editions.ts`, `site/src/i18n/fr.json`, `en.json`.

### S9 `click-first`, the shotgun click before the sign-in

Q.O.D. row 27, Happy path steps 2 and 3, the three new Edge cases and the new Error case. Goal: a runner clicks "Mon dossard" with no account, then signs in with Google, and the click keeps its rank. Smallest change: an unclaimed click is a `shotgun_requests` row with no account, a hashed claim token and a claim deadline. It is ranked, holds its seat and is expired by the same allocation, sweep and handover as any other request. Signing in moves it to the account.

**Rule that must hold.** A click claimed later never bumps a runner already shown "seat won". An unclaimed click counts in the ranking from its server `requested_at`, exactly like a claimed one, and a winner's `holding_since` is written at the click whether or not it has an account.

**Data shape.**

| Table | Change |
|---|---|
| `shotgun_requests` | `account_id` becomes nullable: null while the click is unclaimed. Adds `claim_token_sha256` (hex SHA-256 of the token the browser keeps, null for a signed-in click), `claim_deadline` (`requested_at` + 10 minutes while unclaimed, null once claimed or for a signed-in click) and `pending_team_name` (a relay click's team name until the claim creates the team). `payment_reference` becomes nullable: null while the click is unclaimed, drawn at the claim. |
| `edition_participant_claims`, `payment_reference_claims`, `teams`, `team_members` | Unchanged. The participant claim, the payment reference claim, and for a relay the team and the captain slot, are written at the claim instead of at the click. |

DSQL cannot drop a `NOT NULL` (`docs/knowledge/dsql-postgres-compat-gaps.md` §10), and `0006_registration_and_teams.sql` is not on `main` (measured with `git ls-tree origin/main`), so prod has never held a `shotgun_requests` row. Migrations `0011_click_first.sql` and `0012_reference_at_claim.sql` each drop `shotgun_requests` and create it again with the new shape, then empty `edition_participant_claims`, `payment_reference_claims`, `team_members` and `teams`, whose rows point at the dropped requests. In prod all these tables are empty when they run, in the same deploy as `0006`. The preview of this pull request loses its test registrations.

```ts
interface SeatRequest { /* existing fields */ readonly claimDeadline: Date | null }
interface ShotgunRequestRecord extends SeatRequest { readonly accountId: string | null; readonly claimTokenSha256: string | null; readonly pendingTeamName: string | null; readonly paymentReference: string | null; /* existing fields */ }
type ClaimedShotgunRequest = ShotgunRequestRecord & { accountId: string; paymentReference: string };
interface UnclaimedRequestView { requestId: string; editionSlug: string; kind: RegistrationKind; status: SeatStatus; rank: number | null; waitlistPosition: number | null; claimDeadline: string | null; claimToken: string }
type RegistrationRefusal = /* existing */ | 'claim-token-invalid' | 'click-already-claimed' | 'claim-expired' | 'request-unclaimed';
const CLAIM_WINDOW_MINUTES = 10; // domain/registration-limits.core.ts, read by buildClaimDeadline
```

**Endpoints.**

| Route | Who | Answer |
|---|---|---|
| `POST /api/shotgun-requests` | anyone | Signed in: `201 { registration }`. Signed out: `201 { unclaimedRequest }` with the token, shown once. A signed-out click skips the profile and licence checks, which the profile form after the claim asks for. |
| `POST /api/shotgun-requests/lookup` `{ editionSlug, clicks: [{ requestId, claimToken }] }` | anyone | `200 { unclaimedRequests }`, the live status of each click whose token matches and that no account claimed yet. A forged, unknown, claimed or lost click is left out. At most 10 clicks per call. |
| `POST /api/shotgun-requests/:id/claim` `{ claimToken }` | signed in | `200 { registration }`. `403 claim-token-invalid`, `404 request-not-found` (unknown, or lost and deleted by the sweep), `409 click-already-claimed` (another account), `409 claim-expired` (deadline passed, expired or withdrawn). The same account claiming the same token again gets its registration. |

**Claim rules**, in one transaction that `retryingConflictAbortsOf` retries on a conflict abort:
1. Read the click `FOR UPDATE` and decide with `selectRequestClaimStep` (`shotgun-claim.core.ts`): token, owner, deadline.
2. Insert the participant claim `(edition_slug, account_id)`. Written: create the team for a relay, draw the payment reference and its `payment_reference_claims` row, then set `account_id`, `payment_reference`, `team_id` and clear `claim_deadline`.
3. Refused by the primary key: the account already holds a place. Read it with its seat status. `isClaimedRequestKept` (`shotgun-claim.core.ts`) keeps, in order: a paid place, a live relay membership, then a held seat before a waitlist place, then the older by `requested_at`. A place that ended (expired, withdrawn, refunded) always gives way (Q.O.D. row 28). When the claimed click is kept, the participant claim moves to it, a live dropped place is withdrawn, and `settleReferenceWithin` (`payment-reference.service.ts`) moves the account's own reference to it when nobody else's claim points at the dropped place, or draws one otherwise. `releaseFormerPlaceWithin` (`former-place.service.ts`) then strips a dropped live place of its team and reference, and deletes a dropped ended place that was never paid and holds nobody else, with its team. A paid or refunded place stays for its money history. When the held place is kept, the claimed click is withdrawn with no team and no reference.
4. Every write in step 3 is conditional. The participant claim moves only `WHERE shotgun_request_id` is the id read, and a withdrawal applies only while the request is unpaid and not withdrawn. A write that matches nothing throws `PlaceRaceError` (code `40001`), which the transaction retries. The reference move is keyed by the reference alone: the participant-claim move before it is the one guard, held by the e2e test of two claims at once by an account whose place ended.
5. After the commit, `handOverFreedSeats` passes a seat the withdrawal freed to the next in line.

**Clicking again (Q.O.D. row 28).** A signed-in click whose participant claim is refused reads the held place. If its seat status has ended, the claim moves to a new `shotgun_requests` row ranked from the new click, under the account's reference, and the ended row is released as in step 3. Otherwise it answers `409 already-registered`, a bib included. A new row rather than the reused one keeps rank ties by id, the relay members whose claims point at an old team request, and the paid history of a refunded place intact. The release bounds the rows: an account looping click, withdraw keeps one stored request and one `payment_reference_claims` row (e2e "lets a runner whose place ended click and claim again, under one reference and one stored request"). The rows it keeps are paid places and team requests other runners still point at.

**Code.** The click lives in `shotgun-request.service.ts`, the claim and the lookup in `shotgun-claim.service.ts`, `shotgun-claim.core.ts` and `shotgun-claim.repository.ts`, so `registration.*` stays under the 300-line lint limit. The runner-details rule lives once in `domain/runner-profile.core.ts`, read by the API and the site.

**Sweep.** `selectSweepActions` loses an unclaimed click at its claim deadline whether it holds a seat, waits on the list or an organiser withdrew it, and the handover deletes it (`didDeleteLostClick`, conditional on no account). A claim clears the deadline and sets the account in one write, so the account condition alone refuses to delete a click claimed between the sweep's read and its delete (e2e "never deletes a click claimed between the read and the delete of the sweep"). The seat goes to the next in line with the seat-won push, the same path as an expired payment deadline.

**Organiser.** Mark-paid never refuses for the runner details or the licence (spec row 16). The runner's `transfer-declared` still does. An unclaimed click shows "Sans compte" in place of a name in the admin list.

**Site.**
- `unclaimed-request.utils.ts` keeps every click of the browser as a list in `deviceStorage` (`last-loop-lepin.unclaimed-requests`), parsed with `parseStoredList`, so a click in a second tab never overwrites the first. A click leaves the list when it is claimed, refused for good, or no longer answered by a lookup, which the sweep's delete brings at most one sweep interval after its deadline.
- `useUnclaimedRequests` (`unclaimed-request.queries.ts`) reads the stored clicks' status in one lookup call of at most `MAXIMUM_CLICKS_PER_LOOKUP` (`domain/registration-limits.core.ts`), forgets only the clicks it sent that the server left out, keeps a click another tab stored meanwhile, and refetches every `LIVE_STATUS_POLL_INTERVAL_MS` while the list holds a click. The panel counts down to the claim deadline the server holds, read from the lookup answer.
- A click invalidates the shotgun card's query, so its seat counts move. The card reads "Ouvert le" once the shotgun is open, from the page's clock.
- The Shotgun page shows the kind switch, the team name and "Mon dossard" to a signed-out visitor. While this browser holds live unclaimed clicks, the page shows each click's status and rank, "Temps pour réclamer" with the minutes and seconds left, and the sign-in panel.
- The sign-in panel takes an `onSignedIn` callback. The Shotgun page passes the claim of every stored click, one after the other, and the server keeps the best. Signed in with a live unclaimed click, the page shows a claim button, for a sign-in made elsewhere or a claim that failed on the network.
- Each click panel names its kind. A withdrawn click shows its status with no countdown and no sign-in. A click past its deadline shows "Expiré" until the browser forgets it. Only claimable clicks are claimed at the sign-in.
- Signed in with a place that ended, the page shows the click again (row 28). A live place or a bib hides it.
- On `/paiement`, a refused "Virement envoyé" shows its refusal under the button, with a link "Mes infos coureur" to the profile form when the runner details are the cause.
- The admin confirmation for an unclaimed click reads "Retirer ce clic sans compte ?".
- Signed in with a registration and no emergency contact or birth date, the page shows the profile form (date of birth, emergency contact, phone, licence when the edition asks for it).
- fr and en, parity test, mobile first at 375 px. Labels and values only (row 23).

**Risks.**

| Risk | Likelihood | Mitigation | Detection |
|---|---|---|---|
| Scripted signed-out clicks | medium | Scripted clicks can delay seat results by up to 10 minutes, they cannot take a seat. An unclaimed click is lost at its claim deadline and its seat passes on in click order, and one account holds one place. One click writes one row and no payment reference, and the sweep deletes it once lost. The server does not count clicks per address (operator decision). | `shotgun_request_created` wide events with `registration.owner` = `browser`; `registration.click_lost_count` on the sweep |
| Two claims of one token, or two tokens of one account, at once | medium | Row lock on the click, participant claim by primary key, conditional move and withdrawals, retry on 40001 | e2e "claims one token once when two accounts send it at once" and "keeps one request for an account that claims two clicks at once while it holds a signed-in click" |
| A claimed click bumps a runner shown "seat won" | high impact | Rank reads `requested_at`, written at the click; `holding_since` written at the click for a winner | e2e "keeps the seat a signed-out winner holds when the click is claimed, and never bumps a later winner" |
| A claimed click reaches the transfer without the runner details or the licence the edition asks for | low | The claim stays unconditional. `transfer-declared` refuses with `profile-incomplete` or `licence-required` until the profile form after the claim is filled. The organiser holding the money is never refused. | e2e "refuses the transfer declaration of a claimed click until the runner details are complete" and "lets an organiser holding the money mark a claimed click paid whatever the runner details" |
| A claim after the sweep deleted the click answers `404 request-not-found` instead of `409 claim-expired` | certain past the deadline | The site forgets a click past its deadline before it claims | e2e "loses a click nobody claims at its deadline and pushes its seat to the next in line" |
| The panel polls every 2 seconds while a click is live, each call reads the whole edition | certain | One call per browser for all its clicks, stops when no click is live | `http.route` = `/api/shotgun-requests/lookup` wide events |
| The migration empties the preview's registrations | certain, preview only | Prod has none yet | the preview deploy log |

**Gates.** `pnpm --filter @borso-app/last-loop-lepin run test:core` at 100 % coverage, `scripts/mutate-changed.sh HEAD apps/last-loop-lepin` at 100, `pnpm --filter @borso-app/last-loop-lepin run test:e2e api/src/registration`, `typecheck`, `lint`, `bash scripts/gates/vocabulary-paths.gate.ts`, `bash scripts/gates/migration-sql-dsql-compat.gate.ts`.

### S10 `password-accounts`, an email and a password next to Google

Q.O.D. rows 38 to 44. Goal: a runner creates an account and signs in on `/compte` with an email and a password, and gets the same session a Google sign-in gives. Smallest change: one credential table keyed by the email, one failure counter keyed by the email, one column on `accounts` naming how it signs in, two routes, and one form under the Google button.

**Rule that must hold.** The organiser role reads `accounts.sign_in_method = 'google'` first, then the email lists. A null or `'password'` never makes an organiser, so the check fails closed.

**Data shape.**

| Table | Primary key | Columns |
|---|---|---|
| `accounts` (changed) | unchanged | adds `sign_in_method` text, `'google'` or `'password'`. Nullable with no default, because DSQL adds only such columns (`docs/knowledge/dsql-postgres-compat-gaps.md` §10). The migration sets `'google'` on every existing row, and every write names it. |
| `password_credentials` | `email` (trimmed, lowercased) | `account_id`, `password_hash` (`scrypt$<salt hex>$<key hex>`), `must_choose_password` (true after an organiser's reset, until the owner picks one), `created_at` |
| `password_sign_in_failures` | `email` (trimmed, lowercased) | `attempt_count` integer, `window_started_at` |

The credential is its own table, not columns on `accounts`, for two reasons. Its primary key holds one password account per email without a unique index, which DSQL builds only asynchronously. And the hash stays out of every `accounts` read. The counter has the shape of the `auth_attempts` table 0005 dropped, keyed by email instead of address. Both new tables join `accounts` in the stack's secret tables, so the AI reader and the preview clone never see them. Migration `0013_password_accounts.sql` creates the two tables, adds the column and backfills it.

A password account's id is a random UUID. A Google account's id stays the Google `sub`, which is all digits, so the two never collide.

```ts
type SignInMethod = 'google' | 'password';
interface PasswordSignUpInput { email: string; password: string; displayName: string } // password 8 to 128 characters, name 1 to 80
interface PasswordSignInInput { email: string; password: string; newPassword?: string } // newPassword answers password-change-required
interface PasswordResetInput { email: string; temporaryPassword: string } // organisers only
type AuthDenialReason = 'invalid-token' | 'email-unverified' | 'misconfigured'
  | 'invalid-credentials' | 'too-many-attempts' | 'email-uses-google' | 'email-uses-password'
  | 'password-change-required';
// AdminRegistrationRow adds usesPassword: boolean, so a row offers the reset only for a password account.
interface SignInBudget { maxAttempts: number; windowMilliseconds: number } // 5 attempts per 15 minutes
```

**Endpoints.** Both answer exactly what `POST /api/auth/google` answers on success, `200 { account, expiresAt }` and the `lastloop_session` cookie, through `answerSignedIn`.

| Route | Refusals |
|---|---|
| `POST /api/auth/password/sign-up` `{ email, password, displayName }` | `400` invalid input, `409 email-uses-google`, `409 email-uses-password` |
| `POST /api/auth/password/sign-in` `{ email, password }` | `400` invalid input, `401 invalid-credentials` for an unknown email and for a wrong password alike, `409 email-uses-google`, `429 too-many-attempts` |
| `POST /api/auth/password/sign-in` with `newPassword` | `409 password-change-required` when the credential carries `must_choose_password` and no `newPassword` came; with one, the hash is replaced, the flag cleared and the session opens |
| `POST /api/admin/password-accounts/reset` `{ email, temporaryPassword }` | `200 { ok }`. `401` signed out, `403` not an organiser, `404` no password account for that email (a Google account included), `400` invalid input |
| `POST /api/auth/google` (changed) | adds `409 email-uses-password` when the Google email has a password account |

**Rules.**
1. Sign-up refuses an email any Google account holds, compared trimmed and lowercased. Then one transaction inserts the credential, refused by the email primary key when a password account exists, and the account with `sign_in_method = 'password'`. Then the session opens as for Google.
2. Sign-in first bumps the email's failure counter in one `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` (blueprint `repository-atomic-counter`), and refuses past 5 within the window, the right password included. A success deletes the counter. Each sign-in also deletes counters whose window has ended. The counter counts unknown emails too, so the limit itself tells nothing about an email.
3. The hash is `scrypt` from `node:crypto` with Node's default cost, a 16-byte random salt per password and a 64-byte key. The check recomputes the key with the stored salt and compares with `timingSafeEqual`. The hash and the check live in `password-hash.utils.ts`, deterministic for a given salt. The service draws the salt.
4. A reset writes the temporary hash with `must_choose_password = true`, deletes every session of the account and its failure counter. Q.O.D. row 44.
5. Sign-in answers `email-uses-google` for an email with no credential that a Google account holds. Sign-up already reveals that (row 40), so the sign-in hides nothing more by saying it.

**Code.**
- `api/src/auth/password-hash.utils.ts`, `auth.core.ts` (`isOrganiser` takes the method, the sign-in budget), `auth.schema.ts` (the two tables, the column, the two input schemas), `auth.repository.ts` (the credential, the counter, the Google-email lookup), `password-account.service.ts` (sign-up and sign-in), `auth.controller.ts` (the two routes).
- `auth.service.ts` keeps the session opening and the organiser rule, and `signInWithGoogle` refuses an email with a password account.
- `password-account.controller.ts` holds the organiser route, mounted at `/api/admin/password-accounts`.
- Admin site: `PasswordResetForm.tsx`, in `PasswordResetCard.tsx` on the Inscriptions tab and inline on a password account's row of `RegistrationsPanel.tsx`; `usePasswordReset`; `password-reset.core.ts` maps the 404.
- Site: `PasswordSignInForm.tsx` under the Google button in `SignInPanel.tsx` for `place = 'account'` only, `usePasswordSignIn` and `usePasswordSignUp` in `lib/queries/auth.ts`, the four new reasons in `sign-in-errors.core.ts`, fr and en keys under `account.password`.

**Risks.**

| Risk | Likelihood | Mitigation | Detection |
|---|---|---|---|
| A password account takes an organiser's email and reaches the admin | high impact | `isOrganiser` refuses any method but `'google'` | e2e "never makes an organiser of a password account whose email is listed" |
| Password guessing | medium | 5 attempts per email per 15 minutes, counted atomically | e2e "refuses the sixth attempt within 15 minutes, the right password included" |
| A Google account and a password account created for one email at the same instant | low | Accepted. Each path checks the other before writing, and the window is one request | none |
| An account row written before the migration reads with a null method and loses the organiser role | certain for a moment, prod only | The migration backfills `'google'` before the new code reads it, and a Google sign-in writes it again | the organiser's next admin load |
| Scripted sign-ups fill the accounts table | low | Out of scope, as signed-out clicks are | `http.route` = `/api/auth/password/sign-up` volume |
| A forgotten password needs an organiser | certain | Row 44, the organiser sets a temporary password the owner replaces at sign-in | e2e "lets an organiser set a temporary password that its owner must replace at sign-in" |
| A temporary password told aloud is reused by someone else | low | The owner must replace it at the first sign-in, and the reset signs every device out | e2e "makes the owner of a reset account choose a new password" |

**Gates.** `pnpm exec vitest run --project core --coverage` at 100 %, `pnpm run typecheck`, `pnpm run lint`, `scripts/mutate-changed.sh HEAD apps/last-loop-lepin` at 100, `bash scripts/gates/vocabulary-paths.gate.ts`, the back-e2e files of `api/src/auth/` and `test/race-scenarios/shotgun-2027.test.ts`, and a screen check at 375 and 1280 px, light and dark, fr and en.

## Pattern coherence

- **New dependency:** `google-auth-library` (S3), decided by ADR-2026-12-11T1737. Nothing else is added. Fonts load through a Google Fonts link as `borso-fr` and `skull-king` do, so no `@fontsource` package; the night palette follows the system theme, so no `suncalc`.
- **Moved dependency:** `web-push` moves into `@borso/shared` (S1), so the repository holds one adapter instead of two.
- **State patterns:** device id and clock use the existing `external-store-module` blueprint (`site/src/clock-store.ts`); server state stays in TanStack Query. No new store library.
- **Kept multiplicity:** the browser side of push (`push-subscription.adapter.ts`, `sw.js`) is copied from pragma's shape rather than shared. ADR-2026-12-11T1739 covers the server adapter only, and each app's service worker routes its own notification clicks. A second app importing the browser adapter would make it admissible to `@borso/shared` later.
- **Kept leaflet:** the IGN layers and the Topo layer are Leaflet layers, so `leaflet` stays and no map library is added.

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| Q1 | Transfer or Wero behind a payment-method seam | S4 `api/src/registration/payment-method.core.ts`; `shotgun_requests.payment_method` | `rg -n "payee_iban\|weroHandle\|wero_handle" apps/last-loop-lepin/api/src --glob '!*.test.ts'` prints only `edition-settings.*` and `payment-method.core.ts` |
| Q2 | 72 h deadline, reminder 24 h before, seat passes to the waitlist | S4 `domain/seat-allocation.core.ts`, `registration-sweep.service.ts`; S6 pushes | `seat-allocation.core.test.ts` covers expiry, promotion, reminder; e2e sweep test moves a seat |
| Q3 | One insert per click, rank on read | S4 `POST /api/shotgun-requests` inserts one row plus its claim; `allocateSeats` ranks | `test/race-scenarios/shotgun-2027.test.ts`; `test/burst/shotgun-burst.ts` on the preview prints holders = seats and 0 errors 40001 |
| Q4 | Waiver plus a per-edition licence or PPS switch; no document stored | S4 `waiver_acceptances`, `waiver-text.core.ts`; `accounts.licence_or_pps_number` required when `requires_licence_or_pps` | e2e: click refused with `licence-required` when the switch is on and the number is empty; `rg -n "multipart\|upload" api/src/registration` prints nothing |
| Q5 | Google ID token checked by our API, own session cookie | S3 `google-identity.adapter.ts`, `auth.service.ts` | `auth.service.test.ts` refuses wrong `aud`, wrong `iss`, expired, unverified email |
| Q6 | All Google; organisers by email; PIN removed; writes attributed | S3 `requireOrganiser`, migration 0005, `recorded_by_account_id` | `rg -l "admin_credentials\|auth_attempts\|loginInputSchema\|AdminLoginForm" apps/last-loop-lepin --glob '!node_modules' --glob '!**/migrations/**'` prints only `api/src/database/migrations.audit.test.ts`, whose allow list still names the columns migrations 0000 and 0002 create (base: 11 files) |
| Q7 | Separate relay quota, fixed team size, one bib, join link, one runner per loop | S4 `teams`, `team_members`, `relay_seats`; S7 `ran_by_account_id`; S8 `RelayRanking` | e2e: a 5th join on a team of 4 is refused; core test on relay ranking |
| Q8 | Station passage with a `source`; stations edited per edition | S4 `edition_settings.stations`; S5 `StationListEditor`; S7 `station_passages` | e2e: a passage at an unknown station id is refused with 400 |
| Q9 | Self-punch only by the runner, a relay member, or an organiser | S7 `selectSelfPunchAuthority`, `requireAccount` on the route | `self-punch.controller.test.ts`: anonymous 401, other account 403 and `self_punch_refused`, runner 201 |
| Q10 | Web Push, shared adapter, Home Screen explanation | S1, S6 | `npx tsx scripts/quality/check-shared-package-admission.ts` passes with three importers; `rg -l "from 'web-push'" apps --glob '!node_modules'` prints nothing after S1 (base: 7 files, 4 of them tests) |
| Q11 | The system theme, no toggle | S2 `tokens.css` `@media (prefers-color-scheme: dark)`, `index.html` | `rg -n "data-theme\|ThemeToggle\|lastloop.theme" apps/last-loop-lepin/site/src` prints nothing |
| Q21 | Finisher, derived on read | `ranking.core.ts` `markFinisher` once the race is over or the edition finished; `runner-profile.core.ts` `finisher` standing | `ranking.core.test.ts` asserts `finisher` after `endsAt`, once decided and once finished early |
| Q22 | Admin opens on Inscrits (the shotgun list) during setup, Pointage otherwise | `admin-tabs.core.ts` `selectOpeningAdminTab`, `AdminPage.tsx` | `admin-tabs.core.test.ts` |
| Q24 | First organiser from the repository variable `LAST_LOOP_LEPIN_ORGANISER_EMAILS` | `cdk/bin/cdk.ts`, `deploy.yml`, `ci.yml` | `stack.test.ts` names the variable when it is missing; `rg -n organiserBootstrapEmails apps/last-loop-lepin/cdk.json` prints nothing |
| Q29 | Public privacy page at `/confidentialite`, linked from a footer | `route.core.ts` `privacy`, `routes/PrivacyPage.tsx`, `components/organisms/SiteFooter.tsx`, `privacy.*` and `footer.*` keys in `fr.json` and `en.json` | `route.core.test.ts` parses `/confidentialite`; `App.test.tsx` renders the page signed out and the footer link; `i18n-parity.core.test.ts` |
| Q30 | Bottom navigation hidden while the admin Pointage tab is open | `PunchPanel.tsx` renders `data-hides-bottom-navigation` on its root; `App.tsx` names its shell `group/app` and drops `pb-[68px]` with `has-[[data-hides-bottom-navigation]]:pb-0`; `NavigationBar.tsx` hides the bottom bar with `group-has-[[data-hides-bottom-navigation]]/app:hidden` (CSS `:has()`, Tailwind 4, no `useEffect`, no prop) | browser at 375 × 812, with and without a station: PUNCH visible without scrolling, UNDO at the screen bottom, the bar back on RUNNERS |
| Q31 | The visible button is ours; Google's sits on top of it, transparent | `GoogleSignInButton.tsx` draws the face (`GoogleLogo.tsx`, `account.continue-with-google`); `google-identity.adapter.ts` always renders Google's button at its 400 px maximum, centred over the face and scaled 1.5 by 1.8, so it covers any face up to 600 by 72 px while the widest column is 520 px (`max-w-[560px]` less `px-5`) and the face is 56 px high. Compared: capping the face at 400 px narrows it on desktop against the full-width mockup; measuring the face and rescaling on resize needs a `ResizeObserver`; `prompt()` from our own button is One Tap, held back by its cooldown and not a click-driven popup; the OAuth code or token client returns no ID token, or needs the client secret | `GoogleSignInButton.test.tsx` shows the label; `google-identity.adapter.test.ts` asserts `width: 400`; screenshots at 375 and 1280 px |
| Q38 | Email and password accounts, same session cookie | S10 `password-account.service.ts`, `POST /api/auth/password/sign-up` and `/sign-in`, `answerSignedIn` | `auth.controller.test.ts` signs up, signs out, signs in and reads `/me` |
| Q39 | Never an organiser from a password account | S10 `isOrganiser` reads `accounts.sign_in_method` | `password-account.service.test.ts` with the email on the bootstrap list |
| Q40 | One method per email | S10 `findGoogleAccountByEmail`, `findPasswordCredential`, `signInWithGoogle` | `password-account.service.test.ts` and `auth.service.test.ts` refuse each way |
| Q41 | Salted scrypt, 5 attempts per email per 15 minutes | S10 `password-hash.utils.ts`, `password_sign_in_failures`, `PASSWORD_SIGN_IN_BUDGET` | `password-hash.utils.test.ts`; the sixth attempt refused in `password-account.service.test.ts` |
| Q42 | No email check, no self-service reset | (nothing sends an email) | `rg -n "ses\|nodemailer" apps/last-loop-lepin/api/src` prints nothing |
| Q44 | An organiser sets a temporary password | S10 `resetPassword`, `POST /api/admin/password-accounts/reset`, `PasswordResetForm.tsx` | `auth.controller.test.ts` 200 for an organiser, 403 for a runner, 404 for a Google account |
| Q43 | The form under the Google button, account places only | S10 `PasswordSignInForm.tsx`, `SignInPanel.tsx` | screen check at 375 and 1280 px |
| Q12 | IGN Plan and Ortho, plus the Topo view | S2 `basemap.utils.ts`, `lepin-contours.json` | `rg -n arcgisonline apps/last-loop-lepin/site` prints nothing; the map shows `© IGN` on Plan and Photo |
| Q13 | `/r/:edition/:slug` | S8 `route.core.ts`, `RunnerProfilePage.tsx` | `route.core.test.ts` parses both forms |
| Q14 | Corrections tab calls `PUT /api/admin/punches/:id` | S7 `CorrectionPanel.tsx` | `rg -n "punches\[':id'\]\.\$put" apps/last-loop-lepin/site/src` prints one line in `lib/queries/punches.ts` |
| Changes → Types | Domain types above | S4 `registration.types.ts`, `domain/*.core.ts`; S7 `passage.schema.ts` | typecheck in the pre-commit hook |
| Changes → Records | Eight records with the operator's ownership answers | Data shape table | `rg -n "pgTable\('" apps/last-loop-lepin/api/src` lists each table once |
| Changes → Test strategy | 100 % on the pure cores; burst test | `domain/*.core.ts`, `*.core.ts`, `*.utils.ts` in every slice | the coverage gate in pre-push |
| Analytics | `shotgun_request_created`, `seat_won`, `seat_expired`, `bib_confirmed` (with seat-to-confirmation time), `self_punch_refused`, `push_sent`, `push_failed` (with delay) | wide-event fields set by S4, S6 and S7 services | each service test asserts its event name on the recorded wide event |
| Zero-defect | Sentry tags `shotgun`, `payment`, `push`, `auth`; alerts | tags set in the services; alert rules in `docs/operator-backlog/last-loop-lepin-2027-sentry-alerts.md` (S6) | service tests assert the tag on a reported error |
| Result → palette | Day palette, night when the system theme is dark | S2 | `/visual-validation` day and night boards |
| Result → 375 px | Every screen at 375 px | S2, S5, S7, S8 | `/visual-validation` at 375 px |
| Organiser tasks outside the site | Insurance, declaration, tax | (out of scope) | none |
| Out of scope | Card payment, bank reconciliation, capture hardware, timing chips, native app | (out of scope) | none |

## Mount-time contract

| State | External system | Call | History mode | When |
|---|---|---|---|---|
| Device id | `localStorage['lastloop.device']` | `setItem` of a random UUID when first read and absent | N/A | first push or follow action, never on load |
| Basemap choice | `localStorage['lastloop.basemap']` | `setItem` on switch | N/A | on user action only |
| Service worker | `navigator.serviceWorker` | `register('/sw.js')` | N/A | on the first bell or M'alerter tap, never on load |
| Google script | `<script src="https://accounts.google.com/gsi/client">` | injected by `google-identity.adapter.ts` | N/A | when a sign-in button mounts |

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| The PIN is gone at merge while prod has no Google client id or organiser email, so nobody can open the admin | accepted (row 26) | S3 backlog file; prod deploys without the values and hides the Google button | the account page reads that Google sign-in is not open yet |
| Personal data (birth date, phones, licence number, sessions, push endpoints) copied into previews or read by the agent reader | high | S3, S4, S6 add `accounts`, `account_sessions`, `push_subscriptions`, `follows`, `vapid_key_pair` to the reader block list and every registration table to the preview block list; `edition_settings.payee_iban` and `wero_handle` nullified on preview | `cdk/test/stack.test.ts` asserts each list against the schema barrel's table names |
| A burst at opening fails with 40001 or two runners share a rank | high | Q3 shape: no row is updated by a click; ranks are read; claims are per account | burst script on the preview; Sentry tag `shotgun` and the 5xx alert after `shotgunOpensAt` |
| A seat-count increase gives a waitlisted runner a deadline already passed | medium | `holding_since` and `expired_at` are written, never derived (S4) | `seat-allocation.core.test.ts` case "seats raised after expiries" |
| Marking paid races the sweep's expiry on the same row | medium | both updates are conditional (`WHERE expired_at IS NULL` / `WHERE payment_status <> 'paid'`); a 40001 on mark-paid is answered 409 with `retry` and the admin retries once | e2e test runs both at once and asserts one outcome |
| A relay is confirmed with fewer members than the team size | medium | completeness shown in Inscriptions and on the team screen; product question 2 decides whether it gates confirmation | Inscriptions row shows `2 / 4` |
| Two concurrent joins put a fifth member in a team of four | medium | `team_members` primary key on `(team_id, slot_index)` with slots `1..relay_team_size` | e2e: five concurrent joins, four rows |
| Pushes to followers slow the punch or passage request | medium | sends run with `Promise.allSettled`, the shared adapter's 3 s socket timeout, after the write commits | `push_sent.delay_ms` on the wide event; spec's 30 s target checked in `/visual-validation` notes as unverifiable |
| An iPhone spectator taps the bell and nothing happens | medium | `push-permission.core.ts` returns `needs-home-screen` and `HomeScreenHint` shows the steps | core test on iOS Safari user agents |
| The 1-minute schedule writes to DSQL all year | low | the sweep reads `edition_settings` and returns when no edition is registering or live | wide event `scheduled.job=registration-sweep` with `edition_count=0` |
| talos or pragma push behaviour changes in S1, or their controller tests stop intercepting sends because they spy on a different `web-push` instance | medium | their adapter tests move with the module; call sites keep their urgency and timeout; the three spying tests inject `sender` | `pnpm --filter @borso-app/talos test:core` and the pragma equivalent in S1's gates |
| Google Fonts or IGN tiles fail and the site looks broken | low | font stacks keep system fallbacks; Topo is drawn from a committed file and needs no tile server | `/visual-validation` with the network to those hosts blocked once |
| A runner's displayed deadline moves by up to one minute after the sweep writes `holding_since` | low | the click route writes `holding_since` for winners at once; only waitlist promotions wait for the sweep | e2e: winner's `holding_since` equals `requested_at` |
| Previews cannot use Google sign-in | low | test sign-in behind `ALLOW_TEST_SEED`; ADR-2026-12-11T1737 accepts it | `cdk/test/stack.test.ts` asserts prod has no `ALLOW_TEST_SEED` |
| A waiver text changes after runners accepted it | low | each acceptance stores `text_version` and `text_sha256`; old versions stay in `waiver-text.core.ts` | `waiver-text.core.test.ts` pins each version's hash |

## Code-quality self-check

- [ ] Type assertions are only `as const` and `as unknown`.
- [ ] No `any`.
- [ ] No abbreviations or one-letter locals outside trivial loop indices.
- [ ] Magic numbers and strings extracted to named constants (72 h, 24 h, 30-day session, relay bib offset, slot count, schedule rate, alphabet of the reference).
- [ ] No prose comments. `borso/no-comments` refuses every comment a machine does not read.
- [ ] Function names describe the result, not the mechanism.
- [ ] No `useEffect`: device id and the Google script live in external stores or adapters.
- [ ] Every visible string in `fr.json` and `en.json`; `i18n-parity.core.test.ts` passes.
- [ ] Mobile first with `sm:`/`md:`/`lg:` on layout classes; every screen at 375 px.
- [ ] Every pure helper lives in `<name>.utils.ts` or `<name>.core.ts` with a sibling test at 100 %.
- [ ] Every added DSQL column is nullable with its default in the service; every new uniqueness is a primary key.
- [ ] Conventional-commit scope `last-loop-lepin`, except S1 (`shared`) and the backlog files (`docs`).
- [ ] Each `INVARIANTS.md` touched names the test that holds each new rule.

## Pre-flight gates

Run, in order, before push. Gates 1, 2 and 6 were run on the base tree this session and passed.

1. `pnpm --filter @borso-app/last-loop-lepin build` (base: built in 8.3 s).
2. `cd apps/last-loop-lepin && pnpm test:core && pnpm test:e2e` (base: 866 and 163 tests passed).
3. `pnpm --filter @borso-app/talos test:core` and `pnpm --filter @borso-app/pragma test:core` (after S1).
4. `pnpm --filter @borso/shared test` (base: passed).
5. `npx tsx scripts/quality/check-shared-package-admission.ts` (base: passed).
6. `rg -l "admin_credentials|auth_attempts|loginInputSchema|AdminLoginForm" apps/last-loop-lepin --glob '!node_modules' --glob '!**/migrations/**'` prints only `api/src/database/migrations.audit.test.ts` (base: 11 files).
7. `pnpm --filter @borso-app/last-loop-lepin run synth` succeeds and `cdk.out` holds one `AWS::Scheduler::Schedule`.
8. After the preview deploys: `PREVIEW_URL=<preview> npx tsx apps/last-loop-lepin/test/burst/shotgun-burst.ts` prints holders equal to the seeded seats and zero 40001.
9. `/visual-validation docs/features/last-loop-lepin/edition-2027-registration-and-live/spec/spec.md` on `scripts/dev-server.sh start last-loop-lepin`, at 375 px and desktop, day and night.
10. `/technical-validation docs/features/last-loop-lepin/edition-2027-registration-and-live/spec/spec.md`.
11. human: the operator creates the Google OAuth client and sets the two context values (backlog file) before merge.

## Open questions / unknowns

Product decisions the spec left open. Neither blocks S1 to S3. The first is needed by S4.

1. **What does a relay team pay?** Answered by the operator: a separate relay team price, set in Admin config per edition (`edition_settings.relay_price_cents`, a null reads as the bib price), paid once with the team's reference.
2. **Does a relay bib need a complete team to be confirmed?** The spec says a team is complete with exactly `relay_team_size` signed members, and that a bib is confirmed when an organiser marks it paid. Options: payment alone confirms, and completeness is shown; confirmation waits for both. Recommendation: payment alone, with completeness on the Inscriptions row, so an organiser who received the money never sees it refused.
3. **Who writes the waiver and rules text?** The site keeps the text's version and hash, and the canvas links `reglement-3l-2027.pdf`. Options: the implementer drafts a French text from the research findings (rules, risks, insurance notice) for the operator to correct in the pull request; the organisers supply it before merge. Recommendation: draft it, shown as a page rather than a PDF so its hash matches what the runner read.

Inputs that open sign-in after the merge, without blocking it: the Google OAuth client id and the first organiser emails (S3 backlog file).

Assumptions taken without a product call, because nobody sees the difference: the session lasts 30 days; one participation per account per edition; the bib is the lowest free number at confirmation, relay bibs shown `R<n>`; the registration sweep runs every minute; the payment reference doubles as the team's join code, as on the Équipe relais board.

## Missing technical skills

- A `/dsql` skill: the table shapes above (claims by primary key, nullable added columns, written-not-derived states) were rebuilt from `docs/knowledge/dsql-postgres-compat-gaps.md` and two blueprints.
- A `/web-push` skill: subscription lifecycle, iOS Home Screen rules, VAPID storage, the scheduled sender.
- A `/google-identity` skill: ID token checks and a test sign-in for previews.
- `/impeccable` exists and covers the UI slices' polish. It was not invoked here because the canvas is approved; S2, S5 and S8 briefs name it for the 375 px and contrast pass.
