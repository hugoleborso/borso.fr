# Technical validation — Every Archipel screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: a4751597a99781248c427dc5ffb70139b451c3fe
- Run at: 2026-12-23T12:17:45+00:00
- Round: 2
- Reviewed: c1cbc8c1d98470baa1f51973e13ec72691d45dc5
- Touched workspaces: @borso-app/archipel (site only, as briefed)

No blocking defect is left. The three blocking findings of round 1 are closed, and D07 does not block.

The scope is `git diff b1211e6be3b062c6fcc93ee507cd383bb762d0ea..HEAD` under `apps/archipel/site` and the spec. One commit touches it, `1cfeae655`. It also carries scope round 1 never read, one's own offer on one line and the title limit of 13 characters. Those have rows in A and D. 3 claims routed to /visual-validation; out of scope for this report: the height of the sign-up with the script of Google blocked, the room of the board above five counter-offers at 375 px, and whether 13 wide letters fit the title line.

Paths are relative to `apps/archipel/site/src/components/` unless they start with `lib/`, which is `apps/archipel/site/src/lib/`. "Probe" means the line was changed, the named test file was run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B8 | "The notice of a Google button that did not load leaves once another way is tried" | organisms/account/QuickSignIn.tsx:28 and :36 | `const hasTriedNoWay = google.isIdle && passkey.isIdle;` and `isNoticeShown={isLatestTried && hasTriedNoWay}`. The access key makes `passkey` not idle, and the form makes `isLatestTried` false | PASS |
| A02 | B8 | One notice, "that of the way tried last", between Google and the access key | organisms/account/QuickSignIn.tsx:39 and :51 | `passkey.reset();` before `google.mutate(…)`, and `google.reset();` before `passkey.mutate(…)`, so only the last way can hold an error | PASS |
| A03 | Out of scope, own offer | "Once a counter-offer arrives, one's own offer is written on one line" | organisms/OwnOfferTray.tsx:16, organisms/GameDock.tsx:86, lib/trade-answers.core.ts:14 | `if (!isCountered) return <TradeTray … />;` then `<TermsLine terms={offer} …/>`; `offer.answers.some(({ answer }) => answer.kind === 'counter')` | PASS |
| A04 | Out of scope, titles | "one line up to 13 characters, two smaller lines up to 28 and three small lines past that" | molecules/screen-title.core.ts:3 | `LONGEST_TITLE_BESIDE_AN_ASIDE = 13`, `LONGEST_TITLE_ON_TWO_LINES = 28`, `length <= LONGEST_TITLE_ON_TWO_LINES ? 'two-lines' : 'three-lines'` | PASS |

## Round-1 findings (round 2 only)

No commit message after the reviewed SHA dismisses a finding.

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, two notices when Google does not load and the access key is refused | `1cfeae655` organisms/account/QuickSignIn.tsx:36, see A01 | PASS |
| R02 | A02, a refusal of the access key hidden by an older refusal of Google | `1cfeae655` organisms/account/QuickSignIn.tsx:51, see A02 | PASS |
| R03 | D02, no test on one notice between Google and the access key | `1cfeae655` organisms/account/AccountScreen.test.tsx:408 and :436. Probes: `hasTriedNoWay` removed turns the first red, `google.reset()` removed turns the second red | PASS |
| R04 | A09, three stale sentences of the spec | `1cfeae655` spec.md. The count of fourteen, the sentence on « invité » and « Renvoyer le lien » in the video path of B9 are gone | PASS |
| R05 | B04, three class lists picked by `if` | `1cfeae655` molecules/ScreenHeader.tsx:6, `CLASS_BY_TITLE_FIT: Readonly<Record<TitleFit, string>>` | PASS |
| R06 | D03, no test on one notice at the sign-in | `1cfeae655` organisms/account/AccountScreen.test.tsx:475. Probe: `const refusal = signIn.error` put back turns it red | PASS |
| R07 | D07, no test on a row that grows with the name | Not fixed, and it does not block. The code is right: `min-h-[54px] shrink-0 py-1` at molecules/ScoreRow.tsx:36, `min-h-[50px] py-1 shrink-0` at molecules/groups/LeaderboardItem.tsx:20, `min-h-10 shrink-0` at organisms/groups/GroupMembersPanel.tsx:28. Whether a row grows is layout, which jsdom does not compute, so a core test could only repeat the class names. The claim belongs to /visual-validation, which measured it: visual report 0912 rows 75, D4 and D5 for the end of a game and the ranking, visual report 1100 row D16 for the members ("42 px high in a row of 48 px"). What stays open is that a later edit of these classes turns no test red | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 12 changed `.ts` and `.tsx` files | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | Only the word "as" in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B04 | Standards checklist: "a boolean name is not negated" | Read in full | `const hasTriedNoWay = google.isIdle && passkey.isIdle;` at organisms/account/QuickSignIn.tsx:28. Introduced: this branch; Fix size: one file, such as `hasTriedQuickWay` read with a `!` | FAIL (non-blocking) |
| B05 | Standards checklist, the other bullets that apply to a site | ScreenHeader, screen-title.core, GameDock, OwnOfferTray, QuickSignIn and trade-answers.core read in full | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed b1211e6be3b062c6fcc93ee507cd383bb762d0ea --coverage --reporter=verbose --maxWorkers=1` | 0. 79 files, 1045 tests, coverage 100%. Ran: AccountScreen, GameDock, whole-names, screen-title, shared-surfaces, trade-answers | PASS |
| C02 | @borso-app/archipel | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh b1211e6be3b062c6fcc93ee507cd383bb762d0ea` on screen-title.core.ts and trade-answers.core.ts | 0. 53 mutants killed, 0 survived | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The notice of Google that did not load leaves once the access key is tried | `it('replaces the notice of a Google button that did not load by the refusal of the passkey')` at organisms/account/AccountScreen.test.tsx:408; `expect(screen.getAllByRole('alert').map(…)).toStrictEqual([translate('refusal.too-many-attempts')])` | PASS |
| D02 | The same notice leaves once the form is tried | none. Failing case: `isNoticeShown={hasTriedNoWay}` in organisms/account/QuickSignIn.tsx:36 draws the notice of Google beside a refusal of the form, and the 27 tests of AccountScreen stay green. The code is right today. Fix size: one test | FAIL (non-blocking) |
| D03 | The last refusal wins between Google and the access key, both ways | `it('shows the refusal of the passkey after a refusal of Google, and the other way round')` at organisms/account/AccountScreen.test.tsx:436; `expect(readRefusals()).toStrictEqual([translate('refusal.too-many-attempts')])` | PASS |
| D04 | The refusal of the access key leaves as soon as Google is tried | none. Failing case: `passkey.reset()` removed from organisms/account/QuickSignIn.tsx:39 leaves the old refusal on screen while Google answers, and the 27 tests stay green. The code is right today. Fix size: one assertion in the test of D03 | FAIL (non-blocking) |
| D05 | The sign-in shows one notice at a time | `it('shows only the latest refusal of the sign-in, whichever way was tried')` at organisms/account/AccountScreen.test.tsx:475; `toStrictEqual([translate('refusal.too-many-attempts')])` | PASS |
| D06 | One's own offer takes one line once a counter-offer arrives, and keeps its tray before | `it('writes the own offer on one line once a counter-offer needs the room')` at organisms/GameDock.test.tsx:196; `expect(document.querySelector('[data-testid=trade-tray]')).toBeNull()`. Before: `it('shows a sent offer and the drafts in the trade tray')` at :183; `not.toBeNull()`. Probe: `hasCounter(offer)` replaced by `false` turns the first red | PASS |
| D07 | A title takes one, two or three lines at 13, 14, 28 and 29 characters | `describe('selectTitleFit')` at molecules/screen-title.core.test.ts:5; `[13, true, 'one-line'], [14, true, 'two-lines']`. The classes are read at shared-surfaces.test.tsx:118 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in the reviewed files | Does it write to a database or keep shared state? | `git diff b1211e6be..HEAD --stat -- apps/archipel` lists only files under `site/`, and the diff adds no module-level state, only constants | PASS |

## Blocking findings

None.

## Non-blocking findings

- R07 — No test fails when a row stops growing with a long name. The visual validator measured it.
- B04 — `hasTriedNoWay` is a negated boolean name.
- D02 — No test holds that trying the form removes the notice of a Google button that did not load.
- D04 — No test holds that trying Google removes the refusal of the access key at once.

## Notes

- Should « Clé d’accès » wait while Google answers? Read in the code and not run: pressing it then calls `google.reset()`, so a sign-in by Google that succeeds afterwards still opens the profile, but `onSignedIn` is not called and the notice `signIn.done` is not shown.
- The heights were not measured here. The visual report 1100 read the code before `1cfeae655`, so its failing rows 17, 44, D14, D17 and D18 need a new look at the screen.
- The spec says the two empty states are "under" the table of B13. They are its last two rows.

## Verdict: PASS
