# Technical validation — Friends play Archipel, an original island-settling board game, on their phones

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-knuth-c5cowa
- Base: 375780eef0553be9ade833bf6d7d9ae151ff0a22
- Run at: 2026-12-23T00:47:20+00:00
- Round: 1
- Reviewed: dbb8da160cd56ab84016c6915456fa63c0af9683
- Touched workspaces: `@borso-app/archipel`, `@borso/shared`

One blocking defect. The pieces on the board keep their old vivid colours, because the pictures that draw them were not rendered again with the new palette.

The base is the SHA the previous report reviewed. Categories A and D cover what the four commits since then changed, not the whole spec: the tab icon, the table entry sent several times at once, sign-up with no confirmation, and the board palette.

1 use case routed to /visual-validation; out of scope for this report. It is how the new palette looks on a screen: contrast, tiles told apart, the look of the tab icon.

Paths are under `apps/archipel/` unless they start elsewhere. The probe files were deleted and the one source file changed for a red probe was restored before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Q.O.D. "Does a player confirm their e-mail address?" | "Signing up opens the account at once" | api/src/accounts/accounts.service.ts:154, accounts.controller.ts:64-66 | `return await toSignedIn(await answeringRefusals(async () => await signUpWithPassword(…)))` then `return context.json({ player: signedUp.player }, CREATED);`. Nothing turns the player back into a guest any more | PASS |
| A02 | Same | Sign-up "sends no e-mail" | packages/shared/account-handling/account-handling.core.ts:26 | `export type AccountEmailKind = 'password-reset';` and the `emailVerification` block is gone. The installed Better Auth sends at sign-up only when `options.emailVerification?.sendVerificationEmail` exists | PASS |
| A03 | Same | "the profile shows the address alone" | site/src/components/organisms/account/ProfilePanel.tsx:109 | `<p className="text-muted text-sm wrap-anywhere">{player.email}</p>` | PASS |
| A04 | Same | "« Mot de passe oublié » is the only account e-mail" | api/src/accounts/account-email.core.ts:9 | `const LINK_PARAMETER_BY_KIND … = { 'password-reset': 'reset' }`, the only kind left | PASS |
| A05 | Error cases, reset e-mail | "The screen answers as it always does, « Si un compte existe, le lien est parti. »" | accounts.controller.ts:135-136, site/src/i18n/fr/account.json:36 | `await askForPasswordReset(…); return context.body(null, NO_CONTENT);` and `"sent": "Si un compte existe, le lien est parti."` | PASS |
| A06 | Error cases, reset e-mail | "The refusal is logged and the player keeps playing" | api/src/accounts/account-email.setup.ts:21, ses-account-email.adapter.ts:53 | `addWideEventFields(describeAccountEmailOutcome(email.kind, outcome));` and `return { outcome: 'refused', reason: nameFailure(error) };`. The e2e run printed `"account.email_refused":"MessageRejected"` with status 204 | PASS |
| A07 | Records, `auth_verification` | "a password reset request" is the only source of a row | packages/shared/account-handling/account-handling.core.ts:89-100 | `sendResetPassword: sendingAccountEmail(sendAccountEmail, 'password-reset')` | PASS |
| A08 | Q.O.D. "How warm is the board?" | "Olive greens, brown stone, golden wheat and a muted blue sea" | site/src/styles/tokens.css:53-85 | `--color-tile-wood: #658246;`, `--color-tile-ore: #96857c;`, `--color-tile-wheat: #ddab51;`, `--color-sea: #54919d;`. The tiles read these tokens (PaintedTile.tsx, BoardDefs.tsx) | PASS |
| A09 | Q.O.D. "How warm is the board?" | "Warm board and softer pieces … a red, a blue and an orange less vivid than before" | site/src/assets/figure-bodies.webp, art/figures/lib.py:7, site/src/components/molecules/FigureBody.tsx | Failing case: a blue player builds a road. The road drawn on the board is the old blue, while that player's panel is the new blue. The pieces are pictures with the paint baked in, `source={FIGURE_SHEETS.bodies}`, and neither the picture nor its source changed in the diff. `lib.py` still holds `PAINTS = {'red':'#d7191c','blue':'#2463ff',…,'orange':'#ff8a00','pink':'#ff70d6',…}`, the old tokens. Measured on the shipped sheet, the most saturated fifth of the `road-rising` cell: blue has hue 224 (old token 224, new 215) and pink has hue 316 (old 317, new 331), all at 95 to 100 % brightness where the new red and blue are at 74 and 75 %. `art/figures/README.md` says "The player colours of `lib.py` follow `site/src/styles/tokens.css`", which is no longer true. Fix: change `PAINTS`, run `render.py village` and `pack.py`, commit the new sheet | FAIL (blocking) |
| A10 | Spec amended after the plan | The palette decision has no plan entry | | spec amended after the plan; files taken from the diff | PASS |
| A11 | Commit dd63c524a, no spec line | The tab icon is transparent, and a returning visitor gets the new one | site/public/icons/favicon-16.png, favicon-32.png, site/src/sw/sw-cache.utils.ts:15 | Corner alpha measured at 0 on the 16 px icon and 0 to 1 of 255 on the 32 px one. `return pathname.startsWith(FINGERPRINTED_ASSET_PREFIX);` sends `/icons/` to the network. No font is lost: `site/public` holds no `fonts` folder | PASS |
| A12 | ADR 2026-12-20T1001, amendment | "Its owner can take the account back with a password reset, which ends the open sessions" | packages/shared/account-handling/account-handling.core.ts:99 | The sessions do end. The account is not fully taken back. Failing case, run as a probe: someone signs up with `owner@example.org`, adds a passkey, then the owner resets the password. The reset answers 200 and the old session is nobody, but the passkey still signs in with 200 to the owner's account. The behaviour is older than this branch. The sentence that calls the reset a remedy is new. Fix: remove the account's passkeys on a reset, or correct the sentence | FAIL (non-blocking) |
| A13 | ADR 2026-12-20T1001, amendment | The reset "still waits on production access" | docs/adr/2026-12-20T1001-archipel-account-email-goes-through-ses.md:45 | `docs/operator-backlog/ses-production-access-for-archipel.md`, changed in the same range, records `ProductionAccessEnabled: true` and the review `GRANTED` | FAIL (non-blocking) |
| A14 | Operator backlog, SES | `status: done` | docs/operator-backlog/ses-production-access-for-archipel.md:2 | Its own *Done when* asks that a production reset "reaches an address that was never verified in SES", and its *Evidence* says "No e-mail to a real mailbox has been observed yet." One of the two conditions is unmet | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 28 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP` on the same files | only prose in strings and test titles | PASS |
| B03 | Standards checklist: a rule in `INVARIANTS.md` is still true, and each named test asserts it | the changed rules of `api/src/accounts/INVARIANTS.md` and `api/src/realtime/INVARIANTS.md` read against the code and the named tests | "sends no e-mail" is asserted by `expect(listRecordedAccountEmails()).toEqual([]);`, the reset rule now compares the unknown answer with the known one, and "pushes once" by `toHaveLength(1)` | PASS |
| B04 | Standards checklist, the other `reviewer` bullets | the changed source read against them, within the limit stated in Notes | no finding. The sign-up mutation writes the player from the response, `onSuccess: writePlayer` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core --changed 375780eef0553be9ade833bf6d7d9ae151ff0a22 --coverage --reporter=verbose` | 0. 53 files, 412 tests, 100% coverage | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 375780eef0553be9ade833bf6d7d9ae151ff0a22 --reporter=verbose` | 0. 12 files, 140 tests | PASS |
| C03 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 375780eef0553be9ade833bf6d7d9ae151ff0a22 --reporter=verbose` | 0. 2 files, 23 tests, `account-handling.core.test.ts` included | PASS |
| C04 | @borso-app/archipel | `scripts/mutate-changed.sh 375780eef0553be9ade833bf6d7d9ae151ff0a22 apps/archipel` | 0. 302 mutants, score 100 | PASS |
| C05 | @borso/shared | `scripts/mutate-changed.sh 375780eef0553be9ade833bf6d7d9ae151ff0a22 packages/shared` | 0. 70 mutants, score 100 | PASS |
| C06 | archipel, last-loop-lepin, pragma, skull-king, talos | `pnpm --filter <pkg> run typecheck`, because all five import the shared account factory | 0 for each | PASS |
| C07 | @borso-app/archipel, @borso/shared | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Sign-up opens the account at once, and the guest's seats follow | `it('moves the guest seats to the new account at once, and sends no e-mail')` at api/src/accounts/accounts.controller.test.ts:179; `expect(await listSeatPlayers(seated.code)).toEqual([signedUp.id]);` and `expect(await readMe(browser)).toEqual(signedUp);` | PASS |
| D02 | Sign-up sends no e-mail | Same test; `expect(listRecordedAccountEmails()).toEqual([]);`. The factory: `it('hands the reset e-mail to the sender the app gives, and asks nobody to verify an address')` at packages/shared/account-handling/account-handling.core.test.ts:124; `expect(options.emailVerification).toBeUndefined();` :152 | PASS |
| D03 | The screen says the account is made | `it('signs a guest up and says the account was made, …')` in site/src/components/organisms/account/AccountScreen.test.tsx; `expect(await screen.findByText(translate('signUp.done'))).toBeDefined();` :179 | PASS |
| D04 | The profile shows the address alone | `it('saves a nickname and a colour, shows the address alone and signs out')` at AccountScreen.test.tsx:337; `expect(screen.getByText('ada@example.org')).toBeDefined();` :349, an exact match that a suffix would break | PASS |
| D05 | An old confirmation link opens the usual screen | `it('opens the usual account screen from a confirmation link sent before confirmations ended')` at AccountScreen.test.tsx:330 | PASS |
| D06 | A refused reset e-mail gets the usual answer | `it('answers a reset whose e-mail is refused, and leaves the old password working')` at accounts.controller.test.ts:274; `expect(asked.status).toBe(204);`. The words on screen: AccountScreen.test.tsx:200, `translate('forgot.sent')` | PASS |
| D07 | The reset never tells which addresses have an account | `it('answers the same to a reset asked for an unknown address, and sends nothing')` at accounts.controller.test.ts:288; `expect([asked.status, await asked.text()]).toStrictEqual([known.status, await known.text()]);` | PASS |
| D08 | The refusal is logged | Only the shape of the fields is tested, at account-email.core.test.ts:61. Red probe: with the `addWideEventFields(…)` line removed from account-email.setup.ts:21, the 27 e2e tests of `api/src/accounts` still pass, and the one core test that reaches that file mocks it. The code logs today (A06). Only the test is missing. Fix size: one assertion | FAIL (non-blocking) |
| D09 | The same table entry several times at once counts once | `it('enters once when the same entry arrives several times at once')` at api/src/realtime/socket.service.test.ts:154; `expect(messagesTo('host', 'presence')).toHaveLength(1);` :166. It closes E02 of the previous report | PASS |
| D10 | An icon is not kept for good by the service worker | `it('refuses an icon, whose name stays the same when its drawing changes')` at site/src/sw/sw-cache.utils.test.ts:29 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `signUp` → Better Auth `signUpEmail` (api/src/accounts/accounts.service.ts:154) | Check-then-write: one account per address | Better Auth reads the address, then inserts. `CONSTRAINT "auth_user_email_unique" UNIQUE("email")` holds it at write time, granted by ADR-2026-12-19T1234. A probe sent six sign-ups at once for `ada@example.org`: one user, one account | PASS |
| E02 | The same write | Concurrent proof and refusal | No test sends two sign-ups at once. In the probe one answered 201, one 429, and four answered 500 `unexpected-failure` where a later sign-up answers 409 `email-taken`. No data is wrong. Introduced: pre-existing. Fix size: one file and one test | FAIL (non-blocking) |
| E03 | `askForPasswordReset` (accounts.service.ts:222) | Check-then-write | Each request inserts its own `auth_verification` row under a fresh token. No limit depends on rows read earlier. The attempt budget in front is unchanged | PASS |
| E04 | `returnToGuest` | Removed write path | The transaction that undid a sign-up is gone with the confirmation, and `grep` finds no caller | PASS |
| E05 | `movePlayerRecords` (accounts.repository.ts), reached by sign-up | Two guests moved at once | Not changed. Rows of the game are held first, `holdGamesOfPlayer`, and the concurrent test `keeps one seat for an account two guests of one table sign in to at once` passed in C02 | PASS |
| E06 | Table entry | Concurrent proof | Primary key on the connection, and the new test at socket.service.test.ts:154 fires four entries through `Promise.all` | PASS |
| E07 | Module-level state in the changed API files | Per-process state | `let loadInstance` at account-handling.adapter.ts:54 caches the library instance only. The diff removes one, `openHolders`, and adds none | PASS |

## Blocking findings

- A09 — the pieces on the board keep the old vivid red, blue, orange and pink. Their pictures and `art/figures/lib.py` were not updated with the palette.

## Non-blocking findings

- A12 — after a password reset, a passkey added by whoever opened the account still signs in. The ADR presents the reset as the way to take the account back.
- A13 — the ADR amendment says the reset still waits on production access, which the backlog file records as granted.
- A14 — the SES backlog task is marked done while one of its two conditions was never observed.
- D08 — no test fails when a refused reset e-mail stops being logged.
- E02 — sign-ups sent at once for one address answer 500 instead of `email-taken`, and no test covers it.

## Notes

- Does the time a reset takes tell which addresses have an account? The code awaits the SES call for a known address only (`runInBackgroundOrAwait` with no background handler). The gap was not measured. Sign-up already answers `email-taken`, so the reset is not the only way to learn it.
- The spec names a red, a blue and an orange. The diff also changes the pink, the gold tile, the desert and the sand. The commit message explains the gold only, so the spec line is incomplete.
- Whether the shipped palette matches the mockup was not checked, because the mockup is private to the operator.
- Limit of B04: the service, the setup, the shared factory core, the two adapters, `account-email.core.ts` and the service worker were read whole. The controller, the repository and the other site files were read through their diff and the parts it touches.
- Limit of C06: the other apps on the shared factory were type-checked, not tested. The part removed ran only for an app that passes `sendAccountEmail`, and `grep` finds Archipel alone doing so.
- The unique constraint in E01 was observed on the local Postgres. ADR-2026-12-19T1234 lists its enforcement on Aurora DSQL as unverified.

## Verdict: FAIL
