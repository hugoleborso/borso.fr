# Technical validation — A deleted edition takes no write, and a runner is told what was refused

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 14c692680f09223512546f1a951fcbab59248c08
- Run at: 2026-12-27T12:27:13Z
- Round: 1
- Reviewed: 034e43ef00a1b7c3383998979f5cc4751c4bbec0
- Touched workspaces: `@borso-app/last-loop-lepin`

This is round 1 on the revision made since [`technical-validation-2026-12-27-1120.md`](./technical-validation-2026-12-27-1120.md), which passed. It covers behaviours 17, 18 and 19 of the table, the change to behaviour 11, and the last line of *Decided after the go*. The rows for the rest of the spec stand in the earlier reports. That report failed no row, and no commit message since dismisses one of its findings.

The range also holds `apps/pragma` files. They belong to `band-changes-at-the-same-moment` and are not reviewed here.

2 use cases routed to /visual-validation; out of scope for this report.

Paths are relative to `apps/last-loop-lepin/`. "Red when" means the line was broken in this worktree, the tests were run and failed, and the file was restored. 20 lines were broken that way. 18 turned a test red and 2 did not (D09, D10). Two more cases were run as temporary tests, now deleted (A03, A04).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 17 | On the payment page only the refusal of the last action shows, between the transfer, the waiver, the withdrawal and the alerts | site/src/routes/PaymentPage.tsx:61 | `const [latestAction, setLatestAction] = useState<PaymentAction>('declare');`, which then picks one of the three mutation errors | PASS |
| A02 | Behaviour 17 | The same between a click to claim, the bib, the runner details and the alerts | site/src/routes/ShotgunPage.tsx, `latestAction` | `listPresent(latestAction === 'claim' ? claim.error : null)`, and `isLatestAction={latestAction === 'profile'}`, `'seat'` and `'alert'` on the three others | PASS |
| A03 | Behaviour 17 | The same between a follow and the alerts, and the refusal goes as soon as another action is pressed | site/src/routes/SpectatorPage.tsx:174; site/src/components/organisms/FollowSheet.tsx:56, :193 | The sheet keeps its own `latestAction` and never tells the page: `onAttempt={() => { setLatestAction('alert'); }}`. The page still reads `toggleFollow.isError && !isAlertLatestAction`. **Failing case:** on `/`, tab "Coureurs", open the follow sheet, press "Suivre Alice" and have it refused, press the alerts switch and have it refused, close the sheet. The page shows "Le suivi n'a pas pu être enregistré. Réessaie.", the refusal of the earlier action. Expected: nothing about the follow. Run as a test: `expected [ Array(1) ] to deeply equal []` | FAIL (blocking) |
| A04 | Behaviour 17, and the goal "each refusal is said on the page" | A withdrawal the runner cancels was not tried, so the refusal of the transfer still shows | site/src/routes/PaymentPage.tsx:71-79 | `setLatestAction('withdraw');` runs before `globalThis.confirm(…)`. **Failing case:** press "Transfer sent", press "Withdraw" while the answer is still on its way, cancel the question, then the server answers 409 `not-holding`. The page shows no refusal at all. Run as a test: `expected [] to deeply equal [ "This bib is not waiting for payment." ]`. Non-blocking, because it needs a press during the request, the page still offers "Transfer sent", and the spec does not say what a cancelled withdrawal counts as | FAIL (non-blocking) |
| A05 | Behaviour 17 | The same between the ways to sign in | site/src/components/organisms/SignInPanel.tsx:47-48 | `const failure = { google: googleSignIn.error, test: testSignIn.error, password: null }[` `latestAction` `];`, with `isLatestAction={latestAction === 'password'}` on the password forms. Each of the three handlers sets its own name | PASS |
| A06 | Decided after the go | A refused transfer is said at the foot of the page while the tab of the rules is open | site/src/components/organisms/registration-status.core.ts, `selectPaymentRefusalPlace` | `return tab !== null && tab === OPEN_TAB_BY_VIEW[view](selected) ? tab : 'page';` | PASS |
| A07 | Behaviour 18 | Initials are whole characters, and of two emoji the first stands alone | site/src/lib/initials.utils.ts, `pickInitials` | `const shown = isWiderThanTheMark ? initials.slice(0, 1) : initials;`, over characters from `Intl.Segmenter` | PASS |
| A08 | Behaviour 11 | The stored value is cut to 20 characters at most, never inside one | site/src/lib/visible-characters.utils.ts | `if (kept.length + character.length > maximumLength) break;` | PASS |
| A09 | Behaviour 19 | The labels get room, except with a wrong link and a wrong price or IBAN at once | site/src/components/organisms/registration-settings-form.core.ts, `selectPaymentLabelRoom` | `return isRowAboveIban && invalidFields.has('whatsappUrl') ? 'none' : 'clear';` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 02: a decision lives in a pure function; `.core.ts` against `.utils.ts` | The new functions | `selectPaymentRefusalPlace` and `selectPaymentLabelRoom` are in `.core.ts`. The cutting of characters, which is no race term, is in `.utils.ts` | PASS |
| B02 | Standards checklist, 08: more than two variants through a lookup | The two label classes | `FIELD_PAIR_CLASS_BY_ROOM[paymentLabelRoom]` is a record | PASS |
| B03 | Standards checklist, other bullets | The changed source files under `site/src` | No finding. No route, table, text key or library is added | PASS |
| B04 | Lint, types, unused code | `pnpm exec oxlint --type-aware apps/last-loop-lepin`, `pnpm --filter @borso-app/last-loop-lepin run typecheck`, `pnpm exec knip` | All exit 0 | PASS |
| B05 | No type assertion beyond `as const` and `as unknown`, no `any` | Read in the diff of the changed files | None added | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so every run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 14c692680f09223512546f1a951fcbab59248c08 --coverage --reporter=verbose` | 0 (32 files, 624 tests, 100 % of statements, branches, functions and lines) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 14c692680f09223512546f1a951fcbab59248c08 --reporter=verbose` | 0 (1 file, `registration-facts.service.test.ts`, 2 tests) | PASS |
| C03 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

The range changes no lockfile and holds no merge.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 11: never cut inside a character, a family emoji or a flag included | `keeps %s whole or leaves it out`, site/src/lib/stored-values.utils.test.ts:54. ``expect(readName(`${before}a${character} du lac`)).toBe(`${before}a…`);``. Red when the value is cut with `slice` | PASS |
| D02 | 17: transfer, waiver and withdrawal, gone as soon as another is pressed | `shows in $locale the refusal of the last action tried alone, gone as soon as another is pressed`, site/src/routes/PaymentPage.test.tsx:142. `expect(listAlerts()).toEqual([]);` while the request is out, then `toEqual([texts.registration.error[code]])`. Red without `withdraw.reset()` | PASS |
| D03 | 17: the payment page, between the withdrawal and the alerts | `shows the latest failure alone between the alerts and the other action of $page`, site/src/offline-writes.test.tsx:904, third case. `expect(listAlerts()).toEqual([refusal]);`. Red when the alerts ignore the last action | PASS |
| D04 | 17: a click to claim and the runner details | `shows in $locale the refusal of the last action alone, between a click to claim and the details`, site/src/routes/ShotgunPage.test.tsx:144. `expect(listAlerts()).toEqual([texts.registration.error[refusal]]);`. Red for each of the two gates | PASS |
| D05 | 17: the bib and the alerts | `shows the latest failure alone between the alerts and the bib`, same file:181. `.toEqual([refusal]);`. Red for each of the two gates | PASS |
| D06 | 17: a follow and the alerts, inside the live page and inside the sheet | offline-writes.test.tsx:904, first and second cases. Red for each of the four gates | PASS |
| D07 | 17: a follow and the alerts, once the sheet is closed | (none found) The sheet case reads the dialog alone, `within(dialog ?? document.body)`, so it cannot see the page behind. This is the hole that hides A03 | FAIL (blocking) |
| D08 | 17: the test sign-in and the password | `shows in $locale the refusal of the last way to sign in alone`, site/src/components/organisms/SignInPanel.test.tsx:27. Red for each of the two | PASS |
| D09 | 17: Google and the password | (none found) The test answers `googleClientId: null`, so Google is never on the screen. **Failing case nothing catches:** with `setLatestAction('google')` removed from SignInPanel.tsx, a password refused and then a Google sign-in refused leaves the page without a word on the second, and every test stays green | FAIL (blocking) |
| D10 | 17: the reset link, then another way to sign in | (none found) The test ends on the refusal of the link. With the gate of PasswordResetLinkForm.tsx removed, that refusal stays beside the next one, and every test stays green. Non-blocking: the same gate is held by D08 on the password form | FAIL (non-blocking) |
| D11 | Decided after the go: the refused transfer at the foot of the other tab | PaymentPage.test.tsx:142, after `openTab(texts.payment['waiver-tab'])`: `expect(listAlerts()).toEqual([texts.registration.error['not-holding']]);`. The place itself: `says the refusal of %s, with the view %s and the tab %s, beside its button or on the %s`, registration-status.core.test.ts:318 | PASS |
| D12 | 18: whole characters | `takes whole characters, as a person sees them, from %s`, site/src/lib/initials.utils.test.ts:78. `expect(initialsAvatar(name).initials).toBe(initials);` | PASS |
| D13 | 18: two emoji, the first alone | Same test, cases `['⚽🏃', '⚽']` and `['🇫🇷🇮🇹', '🇫🇷']`. Red when both are kept | PASS |
| D14 | 18: the initials fit the round mark | A browser shows it | routed to /visual-validation |
| D15 | 19: which refusals leave the labels their room | `with %s wrong, gives the labels of the payment tab %s room`, registration-settings-form.core.test.ts, and `1. keeps the labels of the payment settings clear of the focus ring, a refusal included`, site/src/screens-fit-safari.test.tsx:197. `expect(readPairs()).toEqual([clear, clear]);`. Red without the class | PASS |
| D16 | 19: the ring does not cut the label at 375 px | A browser shows it | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | `git diff 14c692680…HEAD --stat -- apps/last-loop-lepin/api` lists one file, `registration-facts.service.test.ts`, where a `describe` title follows a rename | PASS |

## Blocking findings

- A03 — after a refused follow and a press on the alerts in the follow sheet, closing the sheet shows the old refusal of the follow on the live page.
- D07 — no test looks at the live page once the sheet is closed, which is what hides A03.
- D09 — no test holds Google among the ways to sign in, and breaking its line leaves every test green.

## Non-blocking findings

- A04 — a transfer refused after the runner pressed Withdraw and cancelled is never said.
- D10 — no test holds the refusal of the reset link going away when another way to sign in is tried.

## Notes

- `/visual-validation` still has to show D14 and D16.
- The spec numbers two things 17: the row of the table and the paragraph under it, on the sentence of a deleted edition and the tab "Access". Should the paragraph take another number?
- Behaviour 17 opens on "a runner's page with several actions" and then lists where it holds. The self-punch on the live page is not in the list. Should the refusal of a follow also go when a runner punches?
- `Intl.Segmenter` is now built when the module loads. A browser without it would fail to start the site. The browsers the site must support were not found in the spec, so is that accepted?
- Mutation testing was not run here, as the session and CI own it.

## Verdict: FAIL
