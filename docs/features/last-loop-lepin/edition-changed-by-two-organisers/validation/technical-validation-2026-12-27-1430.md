# Technical validation — A deleted edition takes no write, and a runner is told what was refused

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 7195d7ab63586144d68a626923eff8d25c878dfb
- Run at: 2026-12-27T13:18:20Z
- Round: 1
- Reviewed: 9036848c03cf9f5953b0b444ccd8a75f16f89af0
- Touched workspaces: `@borso-app/last-loop-lepin`

This is round 1 on the revision made since [`technical-validation-2026-12-27-1330.md`](./technical-validation-2026-12-27-1330.md), which passed. One commit of the range changes code, `9036848c0`. It covers what behaviours 11, 17, 18 and 19 gained, and the new behaviour 19b. The rows for the rest of the spec stand in the earlier reports. The previous report failed no row, and no commit message since dismisses a finding.

3 use cases routed to /visual-validation; out of scope for this report. They are the pixel positions of behaviour 19, the two lines and the 48 px list that scrolls of 19b, and the button above the bar on a page that does not grow, also of 19b.

Paths are relative to `apps/last-loop-lepin/`. "Red when" means the line was broken in this worktree, the four test files below were run and at least one test failed, and the file was restored. 14 such probes were run. 12 turned a test red, and 2 did not (see Notes). The four files are `offline-writes.test.tsx`, `ShotgunPage.test.tsx`, `initials.utils.test.ts` and `live-feed.core.test.ts`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 17 | Alerts refused from the follow sheet are said on the live page once it is closed | site/src/components/organisms/live-feed.core.ts:31-32; site/src/routes/SpectatorPage.tsx:177 | `if (latestAction !== 'sheet-alert' \|\| isSheetOpen) return null;` then `return hasSheetAlertFailed ? 'push.failed' : null;`, drawn by `<LiveFailure {...liveAction} follow={toggleFollow} isSheetOpen={isFollowSheetOpen} />` | PASS |
| A02 | Behaviour 17 | The same when the answer comes after the sheet is closed | site/src/routes/SpectatorPage.tsx:85; FollowSheet.tsx:198 | `const sheetBell = useApplyPushBell();` lives in the page, which stays mounted, and the sheet receives it as `applyBell={sheetBell}` | PASS |
| A03 | Behaviour 18 | A digit in its box is an emoji, and a plain digit is not | site/src/lib/initials.utils.ts:4 | `\p{Emoji}\p{Variation_Selector}?\p{Enclosing_Mark}`. The enclosing mark is required, so `12` does not match | PASS |
| A04 | Behaviours 11 and 18 | A browser without `Intl.Segmenter` may cut a family emoji or a flag between its parts | site/src/lib/visible-characters.utils.ts:5 | `if (!('Segmenter' in Intl)) return Array.from(text);`. The code is unchanged, and the spec now names the exception | PASS |
| A05 | Behaviour 19 | With a wrong link and a wrong price or IBAN at once, the labels lose their room | site/src/components/organisms/registration-settings-form.core.ts:280-281 | `return isRowAboveIban && invalidFields.has('whatsappUrl') ? 'none' : 'clear';`. The code is unchanged, and the spec now gives the reason | PASS |
| A06 | Behaviour 19b | On a short phone, the list of the clicks gives its room down to 48 px when a detail changed meanwhile, in the details form and in the bib form | site/src/components/organisms/UnclaimedRequestPanel.tsx:41, :47; RunnerProfileForm.tsx:79; ShotgunForm.tsx:243 | `short:in-[:has([data-refusal^='common.changed-meanwhile'])]:min-h-[48px]` on the list and `:shrink-[999]` on its section, with `data-refusal={shownFailure}` on both forms. The built stylesheet holds both rules, as `:where(:has([data-refusal^="common.changed-meanwhile"])) …{min-height:48px}` and `{flex-shrink:999}`. The prefix also matches `common.changed-meanwhile-unread` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 01: "a file name says what the file holds" | The nine changed source files, read in full | `export function selectLiveFailureKey(` at site/src/components/organisms/live-feed.core.ts:26, beside `LiveAction`, `LiveFailureKey` and `LiveFailures`. The rest of the file builds the entries of the feed, and none of these four concerns the feed. A file of their own, such as `live-failure.core.ts`, would say it. Introduced: this branch; Fix size: 5 call sites (the importers of `LiveAction` and `selectLiveFailureKey`: `FollowSheet`, `LiveFailure`, `RaceFeedPanel`, `SelfPunchModal`, `SpectatorPage`), and the tests | FAIL (non-blocking) |
| B02 | Standards checklist, 02: a decision lives in a pure function | The choice of the sentence on the live page | It is in `selectLiveFailureKey`, a `.core.ts` function with its own tests. `LiveFailure` only draws it, as its blueprint `organism-presentational` says | PASS |
| B03 | Standards checklist, other bullets | The nine changed source files | No finding. No text key, route, table, library or effect is added | PASS |
| B04 | Lint, types, unused code | `pnpm exec oxlint --type-aware apps/last-loop-lepin`, `pnpm --filter @borso-app/last-loop-lepin run typecheck`, `pnpm exec knip` | All exit 0 | PASS |
| B05 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nE "\bany\b\|\bas [A-Z]\w+"` on the nine files | No match | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so the run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 7195d7ab63586144d68a626923eff8d25c878dfb --coverage --reporter=verbose` | 0 (17 files, 400 tests, 100 % of statements, branches, functions and lines; the four files named in the preamble are among them) | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

The range changes no lockfile and holds no merge.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17: alerts refused in the sheet are said on the live page once it is closed, and an older failure is not | `says the latest failure alone on the live page once the follow sheet is closed`, site/src/offline-writes.test.tsx:936. After the close, `expect(listAlerts()).toEqual([french.push.failed]);` (:957). Red when the page draws nothing, and when the sheet keeps its own mutation | PASS |
| D02 | 17: said once, not twice, while the sheet is open | Same test, the same assertion before the close (:954). Red when `isSheetOpen` is ignored. Also `leaves the alerts to the sheet while it is open`, live-feed.core.test.ts:350 | PASS |
| D03 | 17: the answer comes after the sheet is closed | `says once on the live page that the alerts failed when the sheet closed before the answer`, offline-writes.test.tsx:960. The permission is answered after the close, then `expect(await readAlert()).toBe(french.push.failed);` (:979). Red when the sheet keeps its own mutation | PASS |
| D04 | 17: that sentence goes as soon as another action is pressed | Same test, `await tap('Suivre Alice');` then `expect(screen.queryByRole('alert')).toBeNull();` (:980-981). `selectLiveFailureKey` ignoring the last action is red too | PASS |
| D05 | 18: a digit in its box is an emoji | `takes whole characters, as a person sees them, from %s`, site/src/lib/initials.utils.test.ts:82, with `['1️⃣2️⃣', '1️⃣']` (:74) and the pair without a variation selector (:75). Red without the new part of the pattern, and without its variation selector | PASS |
| D06 | 18: a plain digit is not | Same test, `['12', '12']` (:77). Red when the pattern accepts `\p{Emoji}` alone | PASS |
| D07 | 11 and 18: a browser without `Intl.Segmenter` | `still loads, and cuts by code points`, site/src/lib/visible-characters.utils.test.ts. `expect(fresh.listVisibleCharacters('a🏃b')).toEqual(['a', '🏃', 'b']);`. A cut by code points is what parts a family or a flag | PASS |
| D08 | 19b: the list gives the room for a changed detail, in the details and in the bib | `takes the room of a detail changed meanwhile in $form from the list of the clicks, and from it alone`, site/src/routes/ShotgunPage.test.tsx:195. `expect(isRoomGiven()).toBe(true);` (:236), with the two classes at :226-227. Red without `data-refusal` on either form, without the 48 px, and without the shrink | PASS |
| D09 | 19b: another refusal takes no room from the list | Same test, `expect(isRoomGiven()).toBe(false);` (:233), after `request-withdrawn` | PASS |
| D10 | 19 and 19b: the pixel positions, the two lines, the scroll, the button above the bar | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | `git diff 7195d7ab6...HEAD --name-only` on `*.service.ts`, `*.repository.ts`, `*.controller.ts`, `api/` and `domain/` prints nothing. The state that moved, `sheetBell`, is a mutation of the page in the browser | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B01 — `selectLiveFailureKey` and the types of the live actions sit in `live-feed.core.ts`, which is about the feed.

## Notes

- `/visual-validation` still has to show D10. The test of 19b reads classes and a selector, so it cannot see a height.
- Row D21 of `visual-validation-2026-12-27-1250.md` measured the button of the bib under the bar after a refused claim whose click expired, and after refused alerts. The new room is given for `common.changed-meanwhile` only, so nothing in this revision changes those two states. The spec names neither. Are they accepted? Not measured here.
- Two probes stayed green: `data-refusal={failure}` in place of `{shownFailure}`, in each form. The list would then stay small after the sentence has left for a later action. The code is right, and the spec does not state this case. Is a test wanted?
- Opening the follow sheet again clears a refused follow (`toggleFollow.reset()` in `SpectatorPage.tsx`) and keeps refused alerts, now that the page holds them. Behaviour 17 allows it, since opening the sheet is not an action. Is the difference wanted?
- Mutation testing was not run here, as the session and CI own it.

## Verdict: PASS
