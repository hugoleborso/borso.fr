# Technical validation — A deleted edition takes no write, and a runner is told what was refused

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 14c692680f09223512546f1a951fcbab59248c08
- Run at: 2026-12-27T12:49:33Z
- Round: 2
- Reviewed: 7195d7ab63586144d68a626923eff8d25c878dfb
- Touched workspaces: `@borso-app/last-loop-lepin`

This is round 2 of [`technical-validation-2026-12-27-1250.md`](./technical-validation-2026-12-27-1250.md), which failed. It reads `034e43ef0..7195d7ab6` and re-checks the three blocking findings. The same commit also fixed the two non-blocking ones, so they have a row too. No commit message in that range dismisses a finding.

The fix also widened behaviour 17 to the punch, to an action that asks a question first, and to a browser that cannot split a text by character. Categories A and D cover those claims. The rows for the rest of the spec stand in the earlier reports.

The range also holds `apps/pragma` files. They belong to `band-changes-at-the-same-moment` and are not reviewed here.

0 use cases routed to /visual-validation; out of scope for this report. The two that round 1 routed still stand there.

Paths are relative to `apps/last-loop-lepin/`. "Red when" means the line was broken in this worktree, four test files were run and one or more tests failed, and the file was restored. 16 such probes were run, and all 16 turned a test red.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 17 | One record of the last action holds for the live page, the follow sheet and the punch dialog | site/src/routes/SpectatorPage.tsx:83-84, :264, :278, :294 | `const liveAction = { latestAction, onAttempt: setLatestAction };`, spread on the three. The sheet has no state of its own left | PASS |
| A02 | Behaviour 17 | The alerts of the sheet and those of the live page are two actions, so one never shows the refusal of the other | site/src/components/organisms/FollowSheet.tsx:195; RaceFeedPanel.tsx:27 | `isLatestAction={latestAction === 'sheet-alert'}` and `isLatestAction={latestAction === 'feed-alert'}` | PASS |
| A03 | Behaviour 17 | A punch counts once it is confirmed, not when its question opens | site/src/components/organisms/SelfPunchModal.tsx:55-56 | `function confirmPunch(): void { onAttempt('punch');` | PASS |
| A04 | Behaviour 17 | A withdrawal counts once it is confirmed | site/src/routes/PaymentPage.tsx:71-77 | `for (const slug of listWhen(isConfirmed, editionSlug)) { setLatestAction('withdraw'); withdraw.mutate(slug); }` | PASS |
| A05 | Commit `7195d7ab6`, behaviours 11 and 18 | The site starts in a browser without `Intl.Segmenter`, and behaviours 11 and 18 are unchanged in the others | site/src/lib/visible-characters.utils.ts:5-7 | `if (!('Segmenter' in Intl)) return Array.from(text);` then `shared.segmenter ??= new Intl.Segmenter();`, whose default granularity is the grapheme, the one set before | PASS |
| A06 | Paragraph 20 | The second 17 of the spec is renumbered | spec.md, under the table | `20. An edition that is gone reads "This edition no longer exists."` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03 (blocking): the live page shows the old refusal of a follow once the sheet is closed | `7195d7ab6` site/src/routes/SpectatorPage.tsx:83, :175. The case of round 1 is now a test, D01, and passes | PASS |
| R02 | D07 (blocking): no test looks at the live page once the sheet is closed | `7195d7ab6` site/src/offline-writes.test.tsx:934. Its `listAlerts` reads the whole page and ends on `expect(listAlerts()).toEqual([]);` after the sheet closes. Red when the press on the alerts of the sheet is not recorded | PASS |
| R03 | D09 (blocking): no test holds Google among the ways to sign in | `7195d7ab6` site/src/components/organisms/SignInPanel.test.tsx:98. The line round 1 named, `setLatestAction('google')`, was removed again, and both locales are red | PASS |
| R04 | A04 (non-blocking): a transfer refused while a withdrawal is cancelled is never said | `7195d7ab6` site/src/routes/PaymentPage.tsx:74. Covered by D03 | PASS |
| R05 | D10 (non-blocking): no test holds the refusal of the reset link going away | `7195d7ab6` SignInPanel.test.tsx:98. Red when the gate of `PasswordResetLinkForm.tsx` is removed | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 05: no family of booleans where one variant belongs | The seven changed source files | `isAlertLatestAction` is gone. `LiveAction = 'follow' \| 'feed-alert' \| 'sheet-alert' \| 'punch'` replaces it (live-feed.core.ts:16) | PASS |
| B02 | Standards checklist, other bullets | The changed source files | No finding. No route, table, text key, library or effect is added | PASS |
| B03 | Lint, types, unused code | `pnpm exec oxlint --type-aware apps/last-loop-lepin`, `pnpm --filter @borso-app/last-loop-lepin run typecheck`, `pnpm exec knip` | All exit 0 | PASS |
| B04 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nwE "any\|as [A-Z]\w+"` on the seven changed source files | No match | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so the run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 034e43ef00a1b7c3383998979f5cc4751c4bbec0 --coverage --reporter=verbose` | 0 (22 files, 454 tests, 100 % of statements, branches, functions and lines; `offline-writes`, `PaymentPage`, `SignInPanel` and `visible-characters.utils` are among them) | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

The range changes no lockfile and holds no merge.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17: a follow and the alerts, on the live page once the sheet closes | `says nothing of an older failure on the live page once the follow sheet is closed`, site/src/offline-writes.test.tsx:934. `expect(screen.queryByRole('dialog')).toBeNull();` then `expect(listAlerts()).toEqual([]);`. Red without the gate on the page | PASS |
| D02 | 17: a follow and the alerts, inside the page and inside the sheet, after the state moved | `shows the latest failure alone between the alerts and the other action of $page`, same file:904. `expect(listAlerts()).toEqual([refusal]);`. Red for each gate and each record of the sheet and of the live page | PASS |
| D03 | 17: a cancelled withdrawal does not count | `still says that the transfer was refused when the runner cancels a withdrawal meanwhile`, site/src/routes/PaymentPage.test.tsx:202. `expect((await screen.findByRole('alert')).textContent).toBe(` `english.registration.error['not-holding']` `);`. Red when the action is recorded before the question | PASS |
| D04 | 17: a confirmed withdrawal counts | `shows in $locale the refusal of the last action tried alone, gone as soon as another is pressed`, same file:142. Red when the confirmed withdrawal is not recorded | PASS |
| D05 | 17: a punch drops the refusal of a follow, while the dialog is open and once it closes | `drops the refusal of a follow once a runner punches, and not when the question opens`, offline-writes.test.tsx:958. `expect(listAlerts()).toEqual([]);` after the confirmation, and again after the close. Red when the punch is not recorded | PASS |
| D06 | 17: opening the question of a punch does not count | Same test, `expect(listAlerts()).toEqual([french.follow.failed]);` after the question is opened and closed. Red when the opening is recorded | PASS |
| D07 | 17: between Google, the password and the reset link | `shows in $locale one refusal between Google, the password and the reset link, in every order`, site/src/components/organisms/SignInPanel.test.tsx:98. `expect(screen.queryAllByRole('alert').map((alert) => alert.textContent)).toEqual([sentence]);` after each try | PASS |
| D08 | Commit `7195d7ab6`: a browser without `Intl.Segmenter` | `still loads, and cuts by code points`, site/src/lib/visible-characters.utils.test.ts:41. `expect(fresh.listVisibleCharacters('a🏃b')).toEqual(['a', '🏃', 'b']);`. Red without the fallback | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | The range changes no file of the app's `api/`. The one module-level state it adds, `shared.segmenter`, is in the site and holds no data | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- The spec does not say what a browser without `Intl.Segmenter` shows. There, a family emoji or a flag can be cut in two, against the words of behaviours 11 and 18. The test accepts it. Should the spec name this exception?
- A runner can press the alerts in the follow sheet and close it before the answer. Read in the code and not run: the refusal leaves with the sheet, and nothing says it on the live page. This was so before the fix, and the spec does not name the case. Is it accepted?
- `LiveAction` names the actions of the live page and sits in `live-feed.core.ts`, whose other exports build the feed. Is that the file a reader would open for it?
- `/visual-validation` still has to show D14 and D16 of the round-1 report.
- Mutation testing was not run here, as the session and CI own it.

## Verdict: PASS
