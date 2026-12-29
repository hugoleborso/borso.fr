# Plan — A group of friends scores its January 2027 "mois des darons"

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible: the plan either named the risk and we missed mitigating it, didn't name the risk at all (planning gap), or named it correctly and the defect comes from elsewhere.

Governing decisions: [ADR-2026-10-23T0227](../../../../adr/2026-10-23T0227-pragma-serves-mcp-from-its-api-lambda.md) puts MCP on the API Lambda, and [ADR-2026-12-19T1234](../../../../adr/2026-12-19T1234-better-auth-carries-every-app-account.md) puts accounts on the shared Better Auth factory. Paths are relative to `apps/mois-des-darons/` unless they start at the repository root. "Copy" means take the named file, rename its nouns, and drop what this app does not use.

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| One month, then frozen | Two Paris instants, no edition table | `domain/competition-phase.core.ts`, `selectPhase(now)`. Every write service calls `assertCompetitionIsOpen(now)` first | `competition-phase.core.test.ts` covers one millisecond each side of both instants |
| Limits | `once`, `daily`, `weekly`, `unlimited`, counted from the current limit | `domain/task-limit.core.ts`, `selectPeriodKey`. Count in `api/src/successes/successes.repository.ts` | Two simultaneous declarations: one 201, one 409 |
| Who sees a proof | The API decides on each image request | `api/src/successes/proof-access.core.ts`, route `GET /api/successes/:id/proof` | Four readers in the controller test: stranger 403, author, admin, former admin 403 |
| First admin | SSM parameter in production, an invented pseudo elsewhere | `api/src/members/first-admin.service.ts` reads `FIRST_ADMIN_PARAMETER` or `FIRST_ADMIN_PSEUDO` | CDK test: production has the parameter name and no pseudo, a preview the reverse |
| Goal, locked on 1 January | Column `goal_points` on `auth_user` | `api/src/members/members.service.ts`, `domain/input-bounds.core.ts` | A change at the Paris midnight answers 409 |
| Admin voting on their own proposal | Allowed | No rule in code, one test names it | `votes.controller.test.ts` |
| Alerting admins | Push after the proposal is stored, never failing it | `api/src/notifications/notifications.service.ts`, called by `tasks.service.ts` | A push service that throws still gives 201 |
| Votes hidden while open | One projection builds every task answer, for the site and for MCP | `api/src/tasks/task-view.core.ts` | A test walks every answer of an open vote and finds no foreign amount, refusal, count or voter |
| Scale 1 to 100 | Whole number | `domain/input-bounds.core.ts`, read by the zod schemas and by the forms | Schema tests at 0, 1, 100, 101 |
| Refusing a success | One admin, trimmed reason required, reason projected to author and admins | `api/src/successes/success-view.core.ts` | A stranger's answer has no `refusalReason` key |
| How a vote closes | Derived at read, nothing scheduled | `domain/task-status.core.ts`, `decideTaskStatus(votes, submittedAt, now)` | `git grep -n "Schedule\|Rule(" apps/mois-des-darons/cdk` prints nothing |
| One refusal, rounding, waiting 24 h | Mean of points votes, half up, under two refusals | Same function, on integers | Table test: `[1,2]` gives 2, `[]` discards, two refusals discard before 24 h |
| MCP server | Stateless, on the API Lambda, one `*-tools.controller.ts` per slice calling the slice's own service | `api/src/mcp/`, `api/src/oauth/` | `tool-coverage.test.ts` |
| What an assistant cannot do | Admin rights, passwords, photos, push, sign-in, grants | `TOOL_EXCLUSIONS` in `api/src/mcp/tool-coverage.core.ts`, one reason each | Same test, stale exclusions included |
| Success with a photo from an assistant | App only | `declare_success` has no photo input, its description says to use the app | Tool schema test |
| Goal of a late sign-up | Set by sign-up, locked by the phase | `POST /api/accounts/sign-up` | Sign-up during January, then `PUT /api/me/goal` answers 409 |
| Removing an admin | Never oneself, never the first admin | `api/src/members/admin-change.core.ts` | Table test |
| Sign-in | Username plugin, generated placeholder address | `api/src/accounts/account-handling.adapter.ts` | Gate 3 below |
| Lost password | New hash, then the member's sessions and assistant tokens deleted in one transaction | `api/src/members/member-password.service.ts`, `api/src/accounts/accounts.repository.ts` | The old cookie and the old bearer both get 401 |
| Refusing after 31 January | Frozen | `assertCompetitionIsOpen` | Every write route is called after the end in one test that lists the routes from the app |
| Who is ranked | Members with one valid success or more, equal points share a rank | `api/src/standings/ranking.core.ts` | `ranking.core.test.ts` |
| Movable clock | Cookie read only when `ALLOW_TEST_SEED` is `1` | `api/src/helpers/clock/request-clock.core.ts`, route in `api/src/__test/` | With the flag off the route is 404 and a forged cookie changes nothing |
| Photos on a developer machine | Same port, two adapters | `api/src/photos/photo-store.setup.ts` | `scripts/dev-server.sh start mois-des-darons`, then a success with a photo shows in Fil |
| Records shown | Six records, ties by alphabetical order plus a count | `api/src/standings/records.core.ts` | One test per record and one tie each |
| One page, `/?ecran=` | Own store, no router package | `site/src/lib/navigation.core.ts`, `navigation.store.ts` | `git diff main...HEAD -- infra/` is empty |
| Visual direction | Tokens once, the starburst as one atom | `site/src/styles/tokens.css`, `site/src/components/atoms/Starburst.tsx` | `/visual-validation` at 375 x 812 |
| Photos re-encoded | JPEG, 1,600 px at most, orientation applied | `site/src/lib/photo-encoding.adapter.ts`, `photo-size.core.ts` | Size test, and no EXIF block in the encoded bytes checked in the browser pass |
| Changes → database | All `auth_user` columns in its `CREATE TABLE` | `api/src/accounts/accounts.schema.ts`, slice 3 | `git grep -n "ADD COLUMN" -- apps/mois-des-darons` prints nothing |
| Changes → repository files | Name of the app | `.github/path-filters.yml`, `commitlint.config.js`, `knip.json`, `docs/VOCABULARY.md` | `scripts/gates/app-registration.gate.ts` |
| **Not in the spec's file list** | The registration gate reads the README image text, and Sentry needs one line per app | `README.md`, `docs/assets/readme/hero.jpg`, `.github/workflows/deploy.yml`, `.github/workflows/preview.yml` (`MOIS_DES_DARONS_SENTRY_DSN`) | `git grep -n MOIS_DES_DARONS_SENTRY_DSN -- .github` prints two lines. It prints none today |
| First-admin command | Create the account first, then write the parameter | `docs/operator-backlog/mois-des-darons-first-admin.md` | The file has `status: open` and a `## Done when` |
| Product events | Five events, no amount, reason or pseudo in a field | `recordProductEvent` in the service that succeeded | Event tests |
| Vitest and Stryker | Two projects, `coverageGate()`, copied from archipel | `vitest.config.ts`, `vitest.mutation.config.ts`, `stryker.config.js` | the `test:core` script of the new workspace |
| Pattern coherence | Server state in TanStack Query, address in one external store, forms in TanStack Form. No router, zustand, chart, date or image package. The only new packages are the two fonts. archipel's websocket, passkey, guest, Google, e-mail and QR parts are not copied | `package.json` | `git diff main...HEAD -- pnpm-workspace.yaml` is empty and `pnpm-lock.yaml` gains two `packages:` entries, `@fontsource/anton` and `@fontsource-variable/archivo` |
| Pattern coherence, duplication | `paris-time`, the observability helpers and the OAuth modules are copied, because the brief forbids changing pragma and `packages/shared` admits a module only when two apps import it | `domain/paris-calendar.core.ts`, `api/src/helpers/` | Named here as a choice. A later pull request may move them |
| Out of scope | Comments, reactions, other pushes, e-mail, undoing a refusal, editing or deleting a task, deleting an account, other languages, other months | (out of scope) | No route, tool or key for them |

### Choices made here, to list in the pull request

| Point | Choice |
|---|---|
| Consent address | `https://<site>/`. The provider appends `?<query>` to the address as text, so an address that already has a query would break. Autoriser opens when the query holds `client_id` and `sig` |
| Pseudo | 2 to 16 characters, letters with accents, digits, space, dot, dash, underscore. Case and Unicode form are ignored for uniqueness, the typed case is shown |
| Password | 8 to 128 characters. The one an admin gives has 12, from an alphabet without look-alikes |
| Sign-up limit | 20 per hour and per address, against 5 in archipel, because seven friends may join on one wifi. Sign-in stays at 10 per 15 minutes |
| Votes of a former admin | They stay counted. The spec does not say, and removing them would move a revealed value |
| `DELETE /api/notifications/subscription` | Open to any signed-in member for their own device, so a former admin who signs out still removes it |
| Proof answers | `Cache-Control: private, no-store`. With `private` alone a browser could reuse a redirect after admin rights are lost |
| Preview admin | Invented pseudo `Grand Daron`, set by the stack outside production |
| Test clock and assistants | An assistant sends no cookie, so on a preview it lives at the real date. Tests inject the clock |
| First-admin read | Cached 60 seconds per Lambda instance. A failed read is not cached |

## Mount-time contract

| State | External system | Call | History mode | When |
|---|---|---|---|---|
| Screen, view, opened task or success | `?ecran=`, `&vue=`, `&tache=`, `&succes=` | none | N/A | Initial render only reads. An unknown value falls back to `classement` |
| Screen change | same | `history.pushState` | push | On tap, never on mount |
| Toggle inside a screen | same | `history.replaceState` | replace | On tap |
| OAuth request | the full query string | none | N/A | Read once and kept as is. Nothing rewrites the address until the member answers, since the signature covers the query |
| Language | `document.documentElement.lang` | `i18n.setup.ts` | N/A | Start, `fr` |
| Service worker | `navigator.serviceWorker.register('/sw.js')` | `site/src/lib/service-worker.setup.ts` | N/A | After load, production build only |
| Invitation dismissed | `localStorage` | `storeInstallDismissal` | N/A | On dismissal, never on mount |

## Slices

One agent per slice, in this order, because the slices that own a table each add one migration to the same journal. Site slices start with the `impeccable` skill and the spec's *Visual direction*. Every file starts from `scripts/blueprint.sh show <id>` and carries `// @FollowsBlueprint <id>`. Each new folder with a rule gets an `INVARIANTS.md` whose rules name their test. An agent adds a `package.json` dependency only from the catalog or at the version another app pins.

Tests sit beside the file and follow one id per kind:

| File under test | Blueprint of its test |
|---|---|
| `*.core.ts`, `*.utils.ts`, `*.schema.ts` | `test-pure-unit` |
| `*.controller.ts` | `test-back-e2e` |
| `*.repository.ts` with a race | `test-repository-integration` |
| `*.middleware.ts` | `test-middleware-integration` |
| `*.adapter.ts` | `test-node-adapter` |
| component | `test-component-render` |
| `*.queries.ts` | `test-query-hook` |
| `*.hook.ts`, `*.store.ts` | `test-hook-probe` |

### 1. Scaffold the app, its stack and its registration

Reference: commit `1abaecf84`, then the current archipel tree.

| New file | Blueprint |
|---|---|
| `package.json`, `cdk.json`, `tsconfig.json`, `tsconfig.cdk.json`, `drizzle.config.ts`, `stryker.config.js`, `vitest.mutation.config.ts`, `vite.config.ts` (site 5182, API 3012) | none, copied from archipel |
| `vitest.config.ts` | `workspace-test-config` |
| `cdk/bin/cdk.ts`, `cdk/lib/stack.ts`, `cdk/test/stack.test.ts` | `cdk-app-entrypoint`, `app-cdk-stack`, `test-cdk-synth` |
| `api/src/app.ts` | `api-composition-root-with-one-error-translation` |
| `api/src/main.ts`, `api/src/main.dev.ts` | `api-lambda-entrypoint`, `api-dev-entrypoint` |
| `api/src/helpers/errors/competition-refusal.types.ts` (closed code list) | `named-domain-error` |
| `api/src/helpers/errors/error-response.core.ts`, `invalid-input.core.ts` | `core-failure-to-response` |
| `api/src/helpers/http/allowed-origin.core.ts` | `core-decision` |
| `api/src/helpers/observability/*` | the id on each archipel file: `core-decision`, `adapter-external-service`, `environment-reader`, `middleware-request-tracing`, `middleware-wide-event` |
| `api/src/database/client.ts`, `schema.ts` | `database-client`, `database-schema-barrel` |
| `api/src/database/migrations.applied.test.ts`, `migrations.audit.test.ts` | `test-back-e2e`, `test-artifact-audit` |
| `test/setup-postgres.ts`, `test/database-utils.ts`, `test/dev-database.setup.ts` | `test-global-setup`, `test-database-isolation`, none |
| `site/src/main.tsx`, `site/src/i18n/i18n.setup.ts`, `react-i18next.d.ts`, `site/src/i18n/fr/common.json` | `site-entrypoint`, `i18n-setup`, `i18n-typed-keys`, none |
| `site/index.html`, `site/public/manifest.webmanifest`, `site/public/icons/*` (192, 512, maskable, apple-touch) | none, held by `scripts/gates/pwa-assets.gate.ts` |
| `VOCABULARY.md`, `domain/INVARIANTS.md` | none |

The stack takes `PreviewableApp` with `bucketNameSuffix: 'account'`, `DsqlClusterStack`, pragma's `extraPathPatterns`, `OAUTH_ISSUER`, `OAUTH_CONSENT_ORIGIN`, a private photo bucket shaped as pragma's uploads bucket, and the first-admin setting. `ssm:GetParameter` is granted in production only, on one parameter. No production clone on previews. Also change the repository files named above, with the title added to the README text. The image itself waits for slice 16. `migrations.applied.test.ts` lands in slice 3 with the first migration.

### 2. Write the domain rules

| New file | Blueprint |
|---|---|
| `domain/competition.types.ts` (`TaskLimit`, `Vote`, `TaskStatus`, `CompetitionPhase`, `RevealedVote`, `ProofAccess`) | `domain-types-module` |
| `domain/paris-calendar.core.ts` (from pragma's `paris-time.core.ts`) | `helper-module` |
| `domain/competition-phase.core.ts`, `task-status.core.ts`, `task-limit.core.ts` | `core-decision` |
| `domain/input-bounds.core.ts` | `core-lookup-table` |

No clock is read here. `now` is always an argument.

### 3. Open accounts, the member's page and the movable clock

| New file | Blueprint |
|---|---|
| `api/src/accounts/accounts.schema.ts` (`auth_user` with `email`, `username`, `display_username`, `goal_points`, `is_admin`, `photo_key`, and `account_attempt`) | `schema-dsql-constraints` |
| `api/src/accounts/account-handling.adapter.ts` | `adapter-external-service` |
| `api/src/accounts/account-attempt.core.ts`, `session-cookie.core.ts`, `pseudo.core.ts` | `core-decision` |
| `api/src/accounts/account-refusal.core.ts` | `core-lookup-table` |
| `api/src/accounts/accounts.environment.ts`, `accounts.repository.ts` | `environment-reader`, `repository-atomic-counter` |
| `api/src/accounts/accounts.service.ts`, `accounts.controller.ts` | `service-orchestration`, `controller-split-routers` |
| `api/src/accounts/member-session.middleware.ts` | `middleware-session-gate` |
| `api/src/members/members.repository.ts`, `member-view.core.ts` | `repository-query`, `core-projection` |
| `api/src/members/first-admin.environment.ts`, `first-admin.service.ts`, `helpers/secrets/parameter-store.adapter.ts` | `environment-reader`, `service-read-model`, `adapter-external-service` |
| `api/src/members/admin.middleware.ts` | `middleware-session-gate` |
| `api/src/me/me.schema.ts`, `me.service.ts`, `me.controller.ts` | `schema-input-only`, `service-clock-injected`, `controller-guarded-router` |
| `api/src/helpers/clock/request-clock.core.ts`, `request-clock.environment.ts` | `core-decision`, `environment-reader` |
| `api/src/__test/test-clock.schema.ts`, `test-clock.controller.ts` | `schema-input-only`, `controller-public-router` |
| `test/account-utils.ts` | `test-fixtures-reading-through-a-schema` |

`FAILED_TO_CREATE_USER` maps to "pseudo pris", because the loser of a simultaneous sign-up gets that code (gate 3). `email` never leaves the adapter. The attempt counter uses the real clock, not the movable one. The cookie is `SameSite=Strict`, as in pragma.

### 4. Store photos behind short-lived addresses

| New file | Blueprint |
|---|---|
| `api/src/photos/photo.types.ts` (`PhotoStore`) | `domain-types-module` |
| `api/src/photos/photo-key.core.ts` (build, and check purpose plus owner) | `core-decision` |
| `api/src/photos/photos.schema.ts`, `photos.environment.ts` | `schema-input-only`, `environment-reader` |
| `api/src/photos/s3-photo-store.adapter.ts`, `local-photo-store.adapter.ts` | `adapter-external-service` |
| `api/src/photos/photo-store.setup.ts` | `adapter-chosen-by-the-composition-root` |
| `api/src/photos/photos.service.ts`, `photos.controller.ts` | `service-clock-injected`, `controller-dispatch` |

Keys are `proofs/<memberId>/<uuid>.jpg` and `portraits/<memberId>/<uuid>.jpg`. The presigner passes `signableHeaders` with `content-type`, which the default leaves unsigned (gate 4). At most 5 MiB. Reads force `ResponseContentType: image/jpeg`. Adds `PUT /api/me/photo` and `GET /api/members/:id/photo`.

### 5. Propose tasks and vote on them

| New file | Blueprint |
|---|---|
| `api/src/tasks/tasks.schema.ts` (`task`, `task_vote`) | `schema-dsql-constraints` |
| `api/src/tasks/tasks.repository.ts`, `votes.repository.ts` | `repository-query`, `repository-idempotent-upsert` |
| `api/src/tasks/task-view.core.ts` | `core-view-hiding-what-only-one-reader-may-see` |
| `api/src/tasks/tasks.service.ts`, `votes.service.ts` | `service-orchestration` |
| `api/src/tasks/tasks.controller.ts`, `votes.controller.ts` | `controller-dispatch`, `controller-guarded-router` |
| `test/competition-utils.ts` | `test-fixtures-reading-through-a-schema` |

The projection returns a union with one shape for an open vote (own vote only) and another for a closed one, so an answer cannot carry both.

### 6. Declare and refuse successes

| New file | Blueprint |
|---|---|
| `api/src/successes/successes.schema.ts` (`success`, `member_task`) | `schema-dsql-constraints` |
| `api/src/successes/successes.repository.ts` | `repository-owned-transaction`, `repository-query` |
| `api/src/successes/success-limit.core.ts`, `proof-access.core.ts` | `core-decision` |
| `api/src/successes/success-view.core.ts` | `core-view-hiding-what-only-one-reader-may-see` |
| `api/src/successes/successes.service.ts`, `successes.controller.ts` | `service-orchestration`, `controller-split-routers` |

The transaction first runs `INSERT INTO member_task … ON CONFLICT DO UPDATE SET touched_at`, then counts, then inserts. `DO NOTHING` would write no row and let two declarations pass. A refusal is a conditional update on `refused_at IS NULL`, so a second admin does not overwrite the first reason.

### 7. Compute the ranking, the race and the records

| New file | Blueprint |
|---|---|
| `api/src/standings/ranking.core.ts`, `race.core.ts` | `core-projection` |
| `api/src/standings/records.core.ts` | `core-decision` |
| `api/src/standings/standings.repository.ts`, `standings.service.ts`, `standings.controller.ts` | `repository-query`, `service-read-model`, `controller-guarded-router` |

Points come from `decideTaskStatus`, never from a stored copy.

### 8. Manage admins, passwords and admin alerts

| New file | Blueprint |
|---|---|
| `api/src/members/admin-change.core.ts` | `core-decision` |
| `api/src/members/temporary-password.utils.ts` | `utils-code-from-an-injected-draw` |
| `api/src/members/members.schema.ts`, `members.service.ts`, `member-password.service.ts`, `members.controller.ts` | `schema-input-only`, `service-orchestration` twice, `controller-guarded-router` |
| `api/src/notifications/notifications.schema.ts` (`push_subscription`, `vapid_key_pair`) | `schema-dsql-constraints` |
| `api/src/notifications/notifications.repository.ts` | `repository-idempotent-upsert`, `repository-write-refused-by-the-primary-key` |
| `api/src/notifications/notifications.core.ts`, `notifications.service.ts`, `notifications.controller.ts` | `core-decision`, `service-orchestration`, `controller-split-routers` |
| `test/push-utils.ts` | `test-fixtures-object-mother` |

Recipients come from the current admins, first admin included, joined to their devices when the task is proposed. The payload holds the task title and `/?ecran=taches&vue=au-vote&tache=<id>`. An endpoint must be `https`.

### 9. Let an assistant connect with OAuth

| New file | Blueprint |
|---|---|
| `api/src/oauth/oauth-server.adapter.ts`, `oauth-request.adapter.ts` | `adapter-external-service` |
| `api/src/oauth/oauth-server.core.ts`, `oauth.core.ts`, `redirect-uri.core.ts`, `token.core.ts` | `core-decision` |
| `api/src/oauth/oauth-path-alias.utils.ts`, `oauth-code-claim.utils.ts`, `api/src/helpers/crypto/token-hash.utils.ts` | `utils-pure-module` |
| `api/src/oauth/oauth.environment.ts` | `environment-reader` |
| `api/src/oauth/oauth-resource.repository.ts`, `oauth-bearer.repository.ts`, `oauth.repository.ts` | `repository-idempotent-upsert`, `repository-query`, `repository-owned-transaction` |
| `api/src/oauth/bearer-session.middleware.ts` | `middleware-session-gate` |
| `api/src/oauth/oauth.schema.ts`, `oauth.service.ts`, `oauth.controller.ts` | `schema-input-only`, `service-orchestration`, `controller-split-routers` |
| `test/mcp-utils.ts` | `test-fixtures-reading-through-a-schema` |

Left in pragma, since they served only its migration: `assistant_client`, `assistant_authorization_code`, `assistant_grant`, `assistant_grant_use`, the account copy SQL, argon2 and the copied-credential paths. The migration creates the `auth_oauth_*` tables. The password reset of slice 8 gains the deletion of the member's assistant tokens here.

### 10. Serve the MCP tools

| New file | Blueprint |
|---|---|
| `api/src/mcp/mcp.types.ts` | `domain-types-module` |
| `api/src/mcp/mcp-server.adapter.ts` | `adapter-external-service` |
| `api/src/mcp/mcp.service.ts`, `mcp.controller.ts` | `service-passthrough`, `controller-dispatch` |
| `api/src/mcp/server-identity.core.ts`, `tool-listing.core.ts` | `core-projection` |
| `api/src/mcp/tool-result.core.ts`, `tool-refusal.core.ts`, `tool-coverage.core.ts` | `core-decision` |
| `api/src/mcp/tool-coverage.test.ts`, `tool-budget.test.ts`, `mcp.controller.test.ts` | `test-back-e2e` |
| `api/src/me/me-tools.controller.ts`, `tasks/tasks-tools.controller.ts`, `successes/successes-tools.controller.ts`, `standings/standings-tools.controller.ts` | `controller-dispatch` |
| `api/src/tasks/task-tool.core.ts`, `successes/success-tool.core.ts`, `standings/standings-tool.core.ts` | `core-projection` |

Tools take a task by id or exact title. Projections start from the slice's view, never from a row, so hidden votes, reasons and proofs are decided once. Admin rights are read again on each call.

### 11. Lay the look, the shell and the entrance

| New file | Blueprint |
|---|---|
| `site/src/styles/tokens.css` | none |
| `site/src/components/atoms/Button.tsx`, `Starburst.tsx`, `TextField.tsx`, `ScoreFigure.tsx`, `Gauge.tsx` | `atom-lookup-variants` |
| `site/src/components/atoms/Icon.tsx` | `atom-icon-registry` |
| `site/src/components/atoms/Portrait.tsx`, `ListRow.tsx`, `PageBody.tsx`, `Panel.tsx`, `FailureNote.tsx`, `Wordmark.tsx` | `atom-plain` four times, `atom-message-from-a-code`, `molecule-presentational` |
| `site/src/components/molecules/SegmentedChoice.tsx`, `EmptyState.tsx`, `Sheet.tsx`, `PasswordField.tsx` | `molecule-choice-without-a-select`, `molecule-presentational` twice, `molecule-local-state` |
| `site/src/components/molecules/PageHeader.tsx`, `CheckboxField.tsx` | `molecule-presentational`, `molecule-field` |
| `site/src/components/organisms/AppShell.tsx`, `NavigationBar.tsx`, `AppErrorBoundary.tsx` | `organism-shell`, `organism-presentational`, `organism-error-boundary` |
| `site/src/components/organisms/EntranceLayout.tsx`, `EntrancePoster.tsx`, `LoadFailure.tsx` | `organism-shell`, then `organism-presentational` twice |
| `site/src/components/organisms/GoalForm.tsx`, `goal-form.core.ts`, `GoalStarburst.tsx` | `organism-form`, `core-form-schema`, `organism-mutation-panel` |
| `site/src/components/organisms/EntranceForm.tsx`, `entrance-form.core.ts` | `organism-form`, `core-form-schema` |
| `site/src/lib/navigation.core.ts`, `navigation.store.ts` | `route-table`, `hook-external-store` |
| `site/src/lib/api.client.ts`, `api-failure.core.ts`, `refusal-label.core.ts`, `query-client.setup.ts` | `typed-api-client`, `core-failure-code-from-an-untrusted-body`, `core-error-to-key`, none |
| `site/src/lib/queries/account.queries.ts` | `query-module`, `query-pessimistic-mutation` |
| `site/src/routes/RootPage.tsx`, `root-page.core.ts`, `EntrancePage.tsx`, `GoalInvitationPage.tsx` | `route-one-screen-at-a-time`, `core-view-intent`, then `route-one-screen-at-a-time` twice |
| `site/src/observability/error-reporting.adapter.ts` | `observability-adapter` |

### 12. Build Tâches

| New file | Blueprint |
|---|---|
| `site/src/routes/TasksPage.tsx`, `tasks-page.core.ts` | `route-list-page`, `core-view-intent` |
| `site/src/components/molecules/TaskRow.tsx`, `RevealedVoteRow.tsx`, `VoteCountdown.tsx` | `molecule-presentational` twice, `molecule-clock-subscriber` |
| `site/src/components/organisms/TaskDetailSheet.tsx`, `VotePanel.tsx`, `ProposeTaskForm.tsx`, `propose-task-form.core.ts` | `organism-query-owning`, `organism-mutation-panel`, `organism-form`, `core-form-schema` |
| `site/src/lib/task-limit-label.core.ts`, `countdown.core.ts`, `countdown.hook.ts` | `core-label-key`, `core-countdown-from-two-instants`, `hook-clock-through-an-external-store` |
| `site/src/lib/queries/tasks.queries.ts` | `query-module`, `query-pessimistic-mutation` |

### 13. Build C'est fait and Fil

| New file | Blueprint |
|---|---|
| `site/src/lib/photo-size.core.ts`, `photo-encoding.adapter.ts`, `photo-preview.adapter.ts`, `object-upload.adapter.ts` | `core-decision`, `injected-browser-api`, `ref-callback-browser-api`, `adapter-direct-upload` |
| `site/src/lib/task-choice.core.ts`, `site/src/components/atoms/PosterBand.tsx`, `site/src/components/molecules/TaskChoiceRow.tsx` | `core-projection`, `atom-lookup-variants`, `molecule-presentational` |
| `site/src/components/molecules/PhotoField.tsx` | `molecule-field` |
| `site/src/routes/DeclarePage.tsx`, `site/src/components/organisms/DeclareSuccessForm.tsx`, `declare-success-form.core.ts` | `route-one-screen-at-a-time`, `organism-form`, `core-form-schema` |
| `site/src/components/organisms/DeclareClosedPanel.tsx`, `WonPointsPanel.tsx`, `won-points-panel.core.ts` | `organism-screen-that-cannot-scroll` twice, `core-view-projection` |
| `site/src/routes/FeedPage.tsx`, `feed-page.core.ts` | `route-list-page`, `core-view-intent` |
| `site/src/components/organisms/FeedBoard.tsx`, `feed-board.core.ts` | `organism-presentational`, `core-view-projection` |
| `site/src/components/molecules/SuccessRow.tsx`, `success-row.core.ts` | `molecule-presentational`, `core-view-projection` |
| `site/src/components/organisms/ProofSheet.tsx`, `RefuseSuccessForm.tsx`, `refuse-success-form.core.ts` | `organism-presentational`, `organism-form`, `core-form-schema` |
| `site/src/lib/queries/successes.queries.ts`, `photos.queries.ts` | `query-module` with `query-pessimistic-mutation`, `query-uncached-mutation` |

The upload finishes before the declaration is sent. A failure keeps the task, the photo and the box as they were. The feed also carries the `photoVersion` of each author, for the portrait.

### 14. Build Classement

| New file | Blueprint |
|---|---|
| `site/src/routes/StandingsPage.tsx`, `site/src/components/organisms/standings-view.core.ts` | `route-one-screen-at-a-time`, `core-view-intent` |
| `site/src/components/organisms/StandingsBoard.tsx`, `RankingList.tsx`, `RecordsList.tsx`, `records-list.core.ts` | `organism-presentational`, `core-view-projection` |
| `site/src/components/organisms/OwnScore.tsx`, `own-score.core.ts` | `organism-presentational`, `core-view-projection` |
| `site/src/components/molecules/RankedMemberRow.tsx`, `ranked-member-row.core.ts` | `molecule-presentational`, `core-projection` |
| `site/src/components/organisms/DayCalendar.tsx`, `day-calendar.core.ts` | `organism-presentational`, `core-view-projection` |
| `site/src/components/organisms/RaceChart.tsx`, `race-chart.utils.ts` | `organism-presentational`, `utils-geometry` |
| `site/src/components/organisms/CountdownPanel.tsx`, `countdown-panel.core.ts` | `organism-screen-that-cannot-scroll`, `core-countdown-from-two-instants` |
| `site/src/lib/queries/standings.queries.ts` | `query-module` |

The race is inline SVG. The slice reads the `dataviz` skill first. Lines differ by label as well as colour.

### 15. Build Moi, Équipe, Assistant, Autoriser and the installable app

| New file | Blueprint |
|---|---|
| `site/src/routes/MePage.tsx`, `AssistantPage.tsx`, `ConsentPage.tsx`, `consent.core.ts` | `route-one-screen-at-a-time`, `route-list-page`, `route-detail-page`, `core-view-intent` |
| `site/src/components/organisms/PortraitPicker.tsx`, `TeamPanel.tsx`, `AlertsToggle.tsx`, `AssistantConnections.tsx` | `organism-mutation-panel` for each |
| `site/src/components/organisms/InstallInvitation.tsx`, `install-invitation.core.ts`, `push-permission.core.ts` | `organism-presentational`, `core-decision`, `core-decision` |
| `site/src/components/molecules/OneTimePassword.tsx`, `CopyAddressRow.tsx` | `molecule-presentational`, `molecule-handing-an-address-to-someone-else` |
| `site/src/lib/clipboard.adapter.ts`, `display-mode.adapter.ts`, `push-subscription.adapter.ts` | `browser-clipboard-write`, `injected-browser-api` twice |
| `site/src/lib/install-dismissal.core.ts`, `install-dismissal.store.ts` | `core-persisted-slice-parsed-not-trusted`, `persisted-store-module` |
| `site/src/lib/service-worker.setup.ts`, `site/public/sw.js` | none, `sw.js` copied from last-loop-lepin |
| `site/src/lib/queries/members.queries.ts`, `push.queries.ts`, `assistant-grants.queries.ts` | `query-module`, `query-pessimistic-mutation` |

The service worker handles push only and caches nothing. Signing out removes the device first, then the session.

### 16. Seed a month and walk the whole journey

| New file | Blueprint |
|---|---|
| `api/src/__test/test-seed-fixture.core.ts` (invented pseudos and tasks), `test-seed-habits.core.ts` (who does what on which days), `test-seed-photos.core.ts` | `core-lookup-table` |
| `api/src/__test/test-seed.core.ts` (the rows of the month around one instant) | `test-fixtures-object-mother` |
| `api/src/__test/test-seed.repository.ts` | `repository-query` |
| `api/src/__test/test-seed.schema.ts`, `test-seed.service.ts`, `test-seed.controller.ts` | `schema-input-only`, `service-orchestration`, `controller-public-router` |
| `test/competition-month.test.ts` (proposal to honours board, with an assistant) | `test-scenario-e2e` |

`test/dev-database.setup.ts` loads the same seed. Walk every screen at 375 x 812 in the four phases (before, vote closed, running, over), fix what scrolls, tune the tool budgets on the seed, add the app's phone to `docs/assets/readme/hero.jpg`, and close `VOCABULARY.md` and `docs/operator-backlog/mois-des-darons-first-admin.md`.

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| An open vote leaks through an answer, a push, an event or a tool | high | One projection with a union type. Tools read the view, not the row. The `vote_cast` event has no amount and does not say whether it is a refusal | Test that proposes with sentinel amounts (37, 73) and searches every route and tool answer, the push body and stdout |
| A private proof is read by a stranger | high | Access decided per request. The key is never in an answer. Keys are bound to purpose and owner. `no-store` | Controller tests for the four readers, a foreign key, and a proof key set as a portrait |
| Two declarations pass one limit | high | `member_task` written first, in a retried transaction | Two tests: `createLockHelpers` proves the second waited, `abortCommitsWritingTable` proves the retry under a DSQL-like abort |
| Somebody takes the first admin's pseudo before the operator | high | The backlog task creates the account first and writes the parameter second. No default in production | CDK test: no pseudo in the production template |
| The test clock works in production | high | One pure function reads the flag before the cookie. The route is mounted under the same flag | Test with the flag off, and `test-cdk-synth` finds no `ALLOW_TEST_SEED` in the production template |
| An admin route is left open to members | high | Admin routers gated once, at the router | Test that lists the routes from `createApp().routes` and calls each admin one as a member |
| An assistant keeps access after a reset, a disconnection or lost rights | high | Tokens deleted with the sessions. The bearer and the rights are read from the database on each call | MCP tests for the three cases |
| `ADD COLUMN … NOT NULL` or `jsonb` reaches DSQL | medium | Every column in its first `CREATE TABLE`, only `text`, `integer`, `boolean`, `timestamptz` | `dsql-lint` at commit, then the preview migration |
| DSQL answers a lost sign-up race with a conflict abort, not a unique violation | medium | The shared client retries, and `FAILED_TO_CREATE_USER` is mapped | Unmapped codes throw and reach Sentry |
| Racing token refreshes both lose, a known limit of the provider | low | pragma's reuse interval and code claim are copied | The assistant asks to connect again |
| The signature of a consent request lasts 10 minutes and a new member signs up slowly | medium | Autoriser says to start again from Claude | `consent.core.test.ts`, and the invalid state in the browser pass |
| `<img>` has no cookie on a preview, where site and API hosts differ | medium | Both hosts are under `borso.fr`, so the request is same-site | Photo row of `/visual-validation` on the preview |
| An iPhone photo cannot be decoded or comes out rotated | medium | `accept="image/*"`, orientation applied at decode, a retry message | Unit tests with a fake decoder. A real iPhone stays a gap named in the pull request |
| Push never reaches a phone | medium | Same code path as last-loop-lepin. Expired devices are pruned | Wide-event fields for sent, failed and pruned. Headless Chromium has no push service, so delivery stays unverified and is named |
| The first-admin parameter cannot be read | medium | The app runs without a first admin | Field `parameter_store.failed_parameters` on the wide event |
| A screen scrolls at 375 x 812 | medium | Detail in a sheet, one toggle view at a time | Slice 16 compares `scrollHeight` with `innerHeight` on each screen that is not a list |
| Personal data enters the public repository | high | Invented names only, the first admin outside the repository | `/technical-validation` reads the seeds and the backlog file for it |
| The tool list grows and costs every conversation | medium | 11 tools and gate 6 | `tool-budget.test.ts` |

## Pre-flight gates

Run on the base `15c38ed9b`, on 2026-12-23, unless a gate says otherwise.

1. Every blueprint id named above exists.
   ```
   $ comm of the hyphenated names in this file with `scripts/blueprint.sh list`
   97 ids known. Not ids: content-type, dsql-lint, no-store, paris-time
   ```
2. The two Paris instants.
   ```
   2026-12-31T22:59:59Z => jeudi 31 décembre 2026 à 23:59:59 UTC+1
   2026-12-31T23:00:00Z => vendredi 1 janvier 2027 à 00:00:00 UTC+1
   2027-01-31T22:59:59Z => dimanche 31 janvier 2027 à 23:59:59 UTC+1
   2027-01-31T23:00:00Z => lundi 1 février 2027 à 00:00:00 UTC+1
   ```
3. Pseudo accounts through the shared factory, on a stub of slice 3 run against a local Postgres 16, with the username plugin and the extra columns. The stub was removed. This check does not cover DSQL itself.
   ```
   sign up "Élise Test"                     ok
   sign up "éLISE test"                     400 USERNAME_IS_ALREADY_TAKEN
   sign up with isAdmin: true in the body   ok, row has is_admin = false
   sign in "ÉLISE TEST"                     ok
   wrong password / unknown pseudo          401 INVALID_USERNAME_OR_PASSWORD, the same for both
   four sign-ups of one pseudo at once      1 ok, 3 answered 422 FAILED_TO_CREATE_USER, one row kept
   new hash written and sessions deleted    old cookie gives no session, old password 401, new password ok
   ```
4. What the presigner signs, on a stub of slice 4.
   ```
   default                          => content-length;host
   signableHeaders + content-type   => content-length;content-type;host
   ```
5. How the provider builds the consent address, read in `@better-auth/oauth-provider` 1.7.31, `redirectWithPromptCode`.
   ```
   return handleRedirect(ctx, `${options?.page ?? path}?${queryParams}`);
   const exp = Math.floor(issuedAt / 1e3) + (opts.codeExpiresIn ?? 600);
   ```
6. Tool budget, held by `api/src/mcp/tool-budget.test.ts` from slice 10. The limits are chosen, not measured. pragma's list is held at 19,000 characters for 37 tools. A breach is fixed by shortening the answer, not by raising the limit.

   | What | Limit |
   |---|---|
   | Tools | 11 |
   | Tool list | 7,000 characters |
   | "Propose these three ideas" | 3 calls, 600 characters |
   | "What can I still do today" on the seed | 1 call, 2,500 characters |
   | "I did the dentist" | 1 call, 200 characters |
   | "Who is winning" on the seed | 1 call, 1,500 characters |
   | "What waits for my vote, give 30 to the first" | 2 calls, 1,500 characters |

7. The `test:full-suite` script of the new workspace, after every slice. Needs the code.
8. The `build` script of the new workspace, and `cdk/test/stack.test.ts`. Needs the code.
9. `git diff --stat main...HEAD -- apps/pragma apps/talos infra packages` prints nothing.
10. `scripts/dev-server.sh start mois-des-darons`, then the whole journey at 375 x 812 with the clock moved. Needs the code.
11. `/technical-validation docs/features/mois-des-darons/competition/spec/spec.md`.
12. `/visual-validation docs/features/mois-des-darons/competition/spec/spec.md`.

## Open questions / unknowns

None blocks the implementation. The points the spec left open are settled in *Choices made here*, all reversible.

## Missing technical skills

- An OAuth and MCP server skill. pragma, talos and now this app each carry a copy of the same modules.
- A phone photo skill (decode, orientation, re-encode, upload). last-loop-lepin, pragma and this app each solve part of it.
