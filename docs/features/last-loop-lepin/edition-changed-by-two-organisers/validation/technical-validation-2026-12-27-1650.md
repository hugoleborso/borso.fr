# Technical validation — A deleted edition takes no write, and a runner is told what was refused

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 7563016ffae1eab09621d1f796a054e212d20d83
- Run at: 2026-12-27T14:18:58Z
- Round: 1
- Reviewed: 34b16bf69dd347e5081c598f0358cd497d64deca
- Touched workspaces: `@borso-app/last-loop-lepin`

This is round 1 on the revision made since [`technical-validation-2026-12-27-1530.md`](./technical-validation-2026-12-27-1530.md), which passed. Two commits of the range change code. `34b16bf69` says a refused punch on the live page, and changes the room of the list of clicks and of the payment labels. `0a09c971c` changes one test helper. The spec changed in behaviours 17, 19 and 19b, and only these have rows. The rows for the rest of the spec stand in the earlier reports. The previous report failed no row, and no commit message since dismisses a finding.

2 use cases routed to /visual-validation; out of scope for this report. They are the pixel positions of behaviours 19 and 19b.

Paths are relative to `apps/last-loop-lepin/`. "Red when" means the line was broken in this worktree, five test files were run and at least one test failed, and the file was restored. 10 such probes were run, and all 10 turned a test red. The files are `offline-writes.test.tsx`, `ShotgunPage.test.tsx`, `screens-fit-safari.test.tsx`, `live-failure.core.test.ts` and `self-punch.core.test.ts`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 17 | A refused punch is said on the live page once its dialog is closed | site/src/components/organisms/live-failure.core.ts:20 | `if (latestAction === 'punch') return isDialogOpen ? null : punchFailureKey;` | PASS |
| A02 | Behaviour 17 | The same when the answer comes after the dialog is closed | site/src/routes/SpectatorPage.tsx:84-85 | `const punch = useSelfPunch();` now lives in the page, which stays mounted, and reaches both `SelfPunchModal` and `LiveFailure` through `liveAction` | PASS |
| A03 | Behaviour 17 | A lost connection reads "Punch interrupted. Try again." on the live page | site/src/components/organisms/self-punch.core.ts:156-160; site/src/i18n/en.json:184 | `if (event.type !== 'server-business-error') return 'self-punch.interrupted';` and `"interrupted": "Punch interrupted. Try again."`. The French key exists too | PASS |
| A04 | Behaviour 17 | While the sheet or the dialog is open, it alone says these two | site/src/routes/SpectatorPage.tsx:91 | `const isDialogOpen = isFollowSheetOpen \|\| punchingRunner !== null;`. The dialog has one way to close, `setPunchingRunner(null)`, so the flag cannot stay true with nothing on screen while the race is shown | PASS |
| A05 | Behaviour 17 | A punch counts once it is confirmed, and the refusal goes at the next action | site/src/components/organisms/SelfPunchModal.tsx, `confirmPunch` | `onAttempt('punch');` is still called there only. A new `punch.mutate(` clears the error of the one before | PASS |
| A06 | Behaviour 17 | The live page gives the cause of the refusal | site/src/components/organisms/self-punch.core.ts:145 | Failing case: the dialog is closed, then `POST /api/self-punches` answers 500, 502 or 404 `EditionNotFoundError`. The live page says "You are not registered as a runner in this edition." to a registered runner. Measured: `selectPunchFailureKey(new ApiError(500, …))` returns `self-punch.rejected.runner-not-in-race`. The line is `reason: reason ?? 'runner-not-in-race'`. Introduced: pre-existing in the dialog, and this branch shows it in a second place. The spec names no sentence for this case. Fix size: one file and its tests | FAIL (non-blocking) |
| A07 | Behaviour 19 | With a wrong link and a wrong price or IBAN at once, the labels lose their 2 px under 576 px high, and keep them above | site/src/components/organisms/RegistrationSettingsForm.tsx:53 | `short:[@media(height>=36rem)]:[&>div]:gap-0.5`. The built stylesheet holds the rule under `@media(min-height:36rem)`, which is 576 px, for the short window and for the taller one marked `data-tight` | PASS |
| A08 | Behaviour 19b | The list of the clicks gives the missing room, down to 48 px, with nothing drawn over it | site/src/components/organisms/UnclaimedRequestPanel.tsx:41, :47 | `in-[:has([data-refusal^='common.changed-meanwhile'])]:contents` on the section, `:min-h-[48px]` and `:shrink-[999]` on the list. The section has no box of its own any more, so it cannot shrink under the list, which was the cause of the cover the visual report measured. The three rules are in the built stylesheet, after the base ones | PASS |
| A09 | Behaviour 19b | This holds on every screen, and not on short ones only | UnclaimedRequestPanel.tsx:41, :47 | The `short:` prefix is gone from the three classes. The gap stays, because the section and `Screen` both use `gap-3` at this width | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, all `reviewer` bullets | The nine changed source files | No finding. The new names are not negated, no text key, effect, route or library is added, and no `dvh` is used. `REJECTION_KEY_BY_REASON` moved to the core file with its values unchanged, and now fails to compile when a reason has no key | PASS |
| B02 | Blueprints | `scripts/blueprint.sh show` for `organism-state-machine`, `organism-presentational`, `core-view-projection`, `core-client-state-machine`, `organism-mutation-panel` and `organism-form` | The dialog still changes its state through `nextStep` only. `LiveFailure` fetches nothing and receives the mutation as a prop | PASS |
| B03 | Lint, types, unused code | `pnpm exec oxlint --type-aware apps/last-loop-lepin`, `pnpm --filter @borso-app/last-loop-lepin run typecheck`, `pnpm exec knip` | All exit 0 | PASS |
| B04 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nwE "any\|as [A-Z][A-Za-z]+"` on the changed files | No match | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so the run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 7563016ffae1eab09621d1f796a054e212d20d83 --coverage --reporter=verbose` | 0 (10 files, 269 tests, 100 % of statements, branches, functions and lines on `live-failure.core.ts` and `self-punch.core.ts`; `offline-writes.test.tsx` is among them) | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

The range changes no lockfile and holds no merge.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17: a refused punch is said once its dialog is closed | `drops the refusal of a follow once a runner punches, and not when the question opens`, site/src/offline-writes.test.tsx:984. After `closePunch()`, `expect(listAlerts()).toEqual([french['self-punch'].interrupted]);`. Red when a punch is never said | PASS |
| D02 | 17: the same when the answer comes after the dialog is closed, with the sentence of a lost connection | `says once on the live page that a punch failed when its dialog closed before the answer`, site/src/offline-writes.test.tsx:1005. `expect(await readAlert()).toBe(french['self-punch'].interrupted);`. Red when `LiveFailure` drops the error of the punch | PASS |
| D03 | 17: while the punch dialog is open, it alone says the punch | `leaves a punch to its dialog while it is open`, site/src/components/organisms/live-failure.core.test.ts. `expect(selectLiveFailureKey('punch', { ...everything, isDialogOpen: true })).toBeNull();`. Red there and in `offline-writes.test.tsx` when the flag is ignored, and when the page leaves the punch dialog out of it | PASS |
| D04 | 17: while the sheet is open, it alone says the alerts | `says the latest failure alone on the live page once the follow sheet is closed`, site/src/offline-writes.test.tsx:936. Red when the page leaves the sheet out of `isDialogOpen` | PASS |
| D05 | 17: the refusal of a punch goes as soon as another is confirmed | Same test as D02. After a second confirmation and a close, `expect(screen.queryByRole('alert')).toBeNull();` | PASS |
| D06 | 17: a refusal by the server keeps its cause on the live page | `names the punch that %s refused as %s`, site/src/components/organisms/self-punch.core.test.ts. `expect(selectPunchFailureKey(error)).toBe(key);` for `race-finished`, a 401, `out-of-zone` and a lost network. An unnamed refusal is A06 | PASS |
| D07 | 19: the labels keep their room above 576 px with both refusals | `1. keeps the labels of the payment settings clear of the focus ring, a refusal included`, site/src/screens-fit-safari.test.tsx. `expect(readPairs()).toEqual([clearWhenTaller, clearWhenTaller]);`. Red without the class | PASS |
| D08 | 19b: the list gives the room, and for a changed detail only | `takes the room of a detail changed meanwhile in $form from the list of the clicks, and from it alone`, site/src/routes/ShotgunPage.test.tsx:213. `expect(list.className).toContain(...)` for the height and the shrink, `expect(list.parentElement?.className).toContain(...)` for `contents`, and `expect(isRoomGiven())` false, true, then false. Red without `contents`, without the shrink, and without the gap above the refusal of the details | PASS |
| D09 | 19 and 19b: measured heights, the two lines, the list that scrolls to its end uncovered, the button above the bar, a page that does not scroll or grow | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | `git diff 7563016ff..HEAD --stat` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file of `api/` or `domain/`. No module-level variable that changes is added | PASS |

## Blocking findings

- None.

## Non-blocking findings

- A06 — A punch that fails on the server (500, 502 or a missing edition) tells a registered runner they are not registered. The live page now repeats what the dialog already said.

## Notes

- The two rows the visual report of 1430 failed, 19b and D22, are both addressed in the code. D22 is covered by D01 and D02. 19b needs a new measure in a browser, because its cover was found by pixels and jsdom draws none.
- The class of 19b now applies on every size, so the measure should include the sizes above 667 px high and the desktop, where `short:` kept it out before.
- `0a09c971c` waits up to 10 s for the two forms of the settings test. It still asserts both buttons by name afterwards, so it weakens no assertion.
- Mutation testing was not run here, as the session and CI own it.

## Verdict: PASS
