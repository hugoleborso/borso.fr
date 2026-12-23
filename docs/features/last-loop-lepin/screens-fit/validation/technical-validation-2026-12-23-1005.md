# Technical validation — Every Last Loop screen fits the screen it opens on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: 7843a743a1c35b68b64450f1aee0ae502dc14772 (merge base of `origin/main`)
- Run at: 2026-12-23T10:35:56Z
- Round: 2
- Reviewed: 77ded5eeaae2b586313ffa01696a7f77d32fd43c
- Touched workspaces: @borso-app/last-loop-lepin

This round reads `git diff b20c6295082d30b79a50aca01a28c57b59a958c1..HEAD` under `apps/last-loop-lepin`, the spec and `docs/standards/04-backend-architecture.md`. The Talos commits in the same range were outside the brief and are not graded. The position line is new scope, so its files are walked in every category.

3 use cases routed to /visual-validation; out of scope for this report: the position line at 375 px with up to ten stations, the smaller marks of the hidden points, the new password form without its drawn title.

`A/` is `apps/last-loop-lepin/api/src/`, `S/` is `apps/last-loop-lepin/site/src/`, `O/` is `S/components/organisms/`. "Probe" means the code was changed to break the claim, the tests were run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Names | "The position line measures its names in the page" | S/lib/text-room.adapter.ts:16, O/timeline-names.hook.ts:14 | `context.font = ...fontWeight fontSize fontFamily`, `Math.ceil(context.measureText(drawn).width)`, read from the drawn name | PASS |
| A02 | Names | "When a word would break, only the points around the runner show their name and time" | O/station-timeline.core.ts, `hasRoomForEveryName` | `if (taken > width) return false;`. Measured in Chrome with the real function and adapter, a copy of the line's CSS and a generic monospace font: 750 random lines of 3 to 10 points at 307, 323, 505 and 588 px, 0 shown with a broken word. "Poste 1" to "Poste 6" at 307 px, broken in the last visual report, is now refused | PASS |
| A03 | Names | The same sentence, read the other way: names stay shown when no word would break | O/station-timeline.core.ts, `MAXIMUM_NAME_LINES = 4` | `countWrappedLines(point, narrowest + share) <= MAXIMUM_NAME_LINES`. Input: one name of the line needs five lines, and every word has room. Result: the names away from the runner are hidden, where the spec gives a broken word as the reason to hide them and says names wrap "on as many lines as they need". 34 of the 750 random lines of A02. The tests hold the limit on purpose, so the spec sentence is what is incomplete. Fix size: one sentence of the spec | FAIL (non-blocking) |
| A04 | Names | "The others keep a smaller mark, and their name and time for screen readers" | O/StationTimeline.tsx:33, :79, :87 | `const HIDDEN_POINT_CLASS = 'min-w-1 shrink-[9999] basis-2'` and `{ 'sr-only': !areAllShown && !isAroundRunner }` on the name and on the time | PASS |
| A05 | Names | The line measures again when its width or its font changes, and never loops | S/lib/text-room.adapter.ts:6 | `watcher.observe(element)` and `document.fonts.addEventListener('loadingdone', onChange)`. The width read is that of the whole line, which does not depend on what is shown, so the answer cannot alternate (inferred from the code) | PASS |
| A06 | 28 | "Nouveau mot de passe" above the form goes, and "the title stays for screen readers" | O/NewPasswordForm.tsx:42 | `<h1 className="sr-only">{t('account.forgotten-password.title')}</h1>` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | B04, the account id in the event of a reset | `77ded5eea` A/auth/password-reset.service.ts:63, `addWideEventFields({ 'auth.is_password_reset': true })`. Held by `'records whether the address is known and that a password changed, and never whose'`, `expect(known + unknown + chosen).not.toContain(secret)` with the account id among the secrets | PASS |
| R02 | C05, two surviving mutants in `failed-query.core.ts` | `77ded5eea`, `redactFailedQuery` moved to `failed-query-report.core.ts`, and the description of a bare driver error asserted again. `scripts/mutate-changed.sh` on both files: 40 mutants, 0 survived, score 100. The same gate fails on another file, see C04 | PASS |
| R03 | A06, the French sentence after a reset request | `77ded5eea` S/i18n/fr.json: "Si ce compte existe, un lien valable une heure est parti. Vois tes indésirables." English: "a link that works for one hour left" | PASS |
| R04 | B05, the standard did not name `error.failed_query` | `77ded5eea` docs/standards/04-backend-architecture.md:236: "holds the statement and the driver's facts, never a parameter". The code matches it | PASS |
| R05 | D12, a slug the client typed stays out of the event | `77ded5eea` A/notifications/notifications.controller.test.ts:237, `expect(events).not.toMatch(/ada-lovelace\|grace-hopper/)`. Probes on `getEdition` and on `followRunner`: red each | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed `.ts` and `.tsx` files of last-loop-lepin | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | only "any" and "as" in prose, `expect.any`, and `import * as` | PASS |
| B03 | Types | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | Each changed source file of the range read in full | No finding. No wide-event field names a person, and the edge of the browser API sits in an adapter | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed b20c6295082d30b79a50aca01a28c57b59a958c1 --coverage --reporter=verbose --maxWorkers=1` | 0. 24 files, 347 tests, coverage 100 %. Ran, among others: StationTimeline, station-timeline.core, text-room.adapter, failed-query.core, failed-query-report.core, wide-event.adapter, AccountPage, screens-fit | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed b20c6295082d30b79a50aca01a28c57b59a958c1 --reporter=verbose --maxWorkers=1` | 0. 41 files, 411 tests, password-reset.service and notifications.controller included | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh b20c6295082d30b79a50aca01a28c57b59a958c1` on station-timeline.core, text-room.adapter, failed-query.core, failed-query-report.core, wide-event.core, wide-event.adapter and error-reporting.adapter, in four runs | 0 each. 0 survived, score 100 on each file | PASS |
| C04 | @borso-app/last-loop-lepin | The same script on `site/src/components/organisms/timeline-names.hook.ts` and failed-query-report.core.ts | 1. Score 29.73 under the threshold of 100: the 26 mutants of the hook have no coverage. Alone, the hook stops the run with "No tests were executed". The script grades `.hook` files and CI runs it, so the mutation job of the pull request will fail. `vitest.mutation.config.ts` runs only `*.{core,utils,adapter,hook}.test.*` on the site, and the hook is tested only by `StationTimeline.test.tsx`. Introduced: this branch. Fix size: one test file | FAIL (blocking) |
| C05 | @borso-app/last-loop-lepin | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Names. Every name shows while no word would break | `'names every point while no word would break'` at O/StationTimeline.test.tsx:55; `expect(listShownNames()).toEqual(['Départ', 'Le Pont', 'La Plage', 'Arrivée'])` | PASS |
| D02 | Names. Only the points around the runner show their name when a word would break | `'names only the points around the runner when a word would break'` at O/StationTimeline.test.tsx:60; `expect(listShownNames()).toEqual(['Le Pont', 'La Plage'])` | PASS |
| D03 | Names. They wrap at a space or a hyphen | `describe('hasRoomForEveryName')` in O/station-timeline.core.test.ts; `['a name that wraps after its hyphens', ..., 50, true]` and `['a hyphen that has no room', ..., 49, false]` | PASS |
| D04 | Names. The line measures again when its width or font changes | `'measures again when the line or its font changes'` at O/StationTimeline.test.tsx:66; `expect(listShownNames()).toHaveLength(NODES.length)`. The subscription itself: `'watches the size of the element and the arrival of a font, until it stops'` in S/lib/text-room.adapter.test.ts | PASS |
| D05 | Names. The time drawn under a name counts in the room | Held in the core only. Failing case: in O/timeline-names.hook.ts:17 `Math.max` becomes `Math.min`, so the time never counts, and a point "Lac" passed at 12:03 gets a column narrower than its time. Every test of `StationTimeline` passes (mutant survived in the run of the first note) | FAIL (non-blocking) |
| D06 | Names. The line measures again when a name or a time changes | None. Failing case: the dependencies `[drawnTexts, gap]` at O/timeline-names.hook.ts:41 become `[]`, so a runner who passes a station adds a time and the line keeps its former answer until it is resized. Every test of `StationTimeline` passes (same run) | FAIL (non-blocking) |
| D07 | 28. The title of the new password form stays for screen readers | None. Failing case: the `h1` of O/NewPasswordForm.tsx:42 is deleted, so `/compte?reset=<token>` has no title for a screen reader. The 98 tests of AccountPage and screens-fit pass (probe) | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `chooseNewPassword` → `spendPasswordResetLinks` (A/auth/password-reset.service.ts:52), event field only | Check-then-write | Unchanged: the transaction spends the link with one `delete … returning`, and `if (accountId === null) throw denyPasswordSignIn('reset-link-expired')` refuses the loser. `'changes the password once out of two resets sent at once with one link'` in A/auth/password-reset.service.test.ts, run in C02 | PASS |
| E02 | The rest of the range | Per-process state | No other write path changes, and the diff adds no module-level variable that is not a constant | PASS |

## Blocking findings

- C04 — `timeline-names.hook.ts` has no test the mutation gate runs, so the mutation job of the pull request will fail.

## Non-blocking findings

- A03 — The names are also hidden when one needs more than four lines, which the spec does not say.
- D05 — No test holds that the time drawn under a name counts in the room.
- D06 — No test holds that the line measures again when a name or a time changes.
- D07 — No test holds the title of the new password form for screen readers.

## Notes

- C04, what the fix needs. Copying `StationTimeline.test.tsx` to `timeline-names.hook.test.tsx` made the gate run, with 16 mutants killed and 8 survivors, score 66.67 (measured, then removed). So renaming the test is not enough. The survivors are `Math.max` at line 17, `useState(false)` at line 31, five on `line === null || drawnTexts === ''` at line 34, and the dependency list at line 41. Closing D05 and D06 covers two of them. `drawnTexts === ''` looks impossible in the app, since the start and the finish always have a name. Can that half of the condition go?
- A station name typed with a non-breaking space is split where the browser does not split it. "Poste 1" with that space, alone in a column of 34 to 46 px, was judged to fit and was broken (measured in Chrome). The pattern `[^\s-]*[\s-]?` predates this round. Can a station name reach the database with such a space?
- A02 was measured with a generic monospace font, not with IBM Plex Mono and Big Shoulders. The visual validation reads the real fonts.

## Verdict: FAIL
