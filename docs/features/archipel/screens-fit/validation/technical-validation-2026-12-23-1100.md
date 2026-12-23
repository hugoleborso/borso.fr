# Technical validation — Every Archipel screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: f9dfb63eb9ece88aa5532360f4019f3d079429ab
- Run at: 2026-12-23T12:00:49+00:00
- Round: 1
- Reviewed: b1211e6be3b062c6fcc93ee507cd383bb762d0ea
- Touched workspaces: @borso-app/archipel (site only, as briefed; the api is reviewed apart)

The access key and the Google button still break the rule of one notice at a time. That is the only blocking defect.

The scope is the spec and the site files of the branch's own commits, `bbaf22317` and `ba9871cc8`, plus the conflict resolution of `b1211e6be`. The other site changes of the diff come from merges of `main`. 3 claims routed to /visual-validation; out of scope for this report: the height of the sign-up with one notice, the wrap of a large offer at 375 px, and whether a wide group title fits its lines.

Paths are relative to `apps/archipel/site/src/components/` unless they start with `lib/`, which is `apps/archipel/site/src/lib/`. "Probe" means the line was put back to its older form, the 939 tests of `site/src/components` were run, and the file was restored at the end.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B8 | "The sign-in and the sign-up show one notice at a time" | organisms/account/QuickSignIn.tsx:27 and GoogleButton.tsx:42 | `isNoticeShown={isLatestTried}` and `hasFailedToLoad && isNoticeShown`. Failing case: a guest opens the sign-up, the script of Google does not load, then he presses « Clé d’accès » and is refused. Two alerts are drawn, « Google ne répond pas. Essaie une autre méthode. » and « Trop d’essais. Réessaie dans quelques minutes. ». Observed in a temporary test. Both notices belong to the way `quick`, so nothing hides either. The page then scrolls at 375 x 667 (inferred: the visual report 0912 measured 717 / 667 with the notice of Google and another one). The sign-in does the same | FAIL (blocking) |
| A02 | B8 | "that of the way tried last" | organisms/account/QuickSignIn.tsx:27 | `isLatestTried ? (google.error ?? passkey.error) : null`. Failing case: Google answers a refusal, then « Clé d’accès » is refused with `too-many-attempts`. The screen still says « La connexion Google n’est pas encore ouverte. » and never « Trop d’essais… ». Observed in a temporary test. The error of Google wins whatever came last | FAIL (blocking) |
| A03 | B8 | A refusal of the form replaces that of the quick ways, and the reverse | organisms/account/AccountScreen.tsx:55, SignUpForm.tsx:24, PasswordSignInForm.tsx:30 | `isLatestTried: latestTried === way`; `const refusal = isLatestTried ? signUp.error : null` | PASS |
| A04 | B9 | The profile shows one notice, welcome, added key and refusal included | organisms/account/ProfilePanel.tsx | `const notice = latest ?? welcome;` with `onSuccess: () => setLatest({ tone: 'success', key: 'profile.passkeyAdded' })` and `onError: refuse` | PASS |
| A05 | Out of scope, titles | "up to three lines, smaller past 28 characters" | molecules/screen-title.core.ts:5 | `if (length <= LONGEST_TITLE_ON_TWO_LINES) return 'line-clamp-2 text-base …'; return 'line-clamp-3 text-sm leading-4 wrap-anywhere'`. Three lines of 16 px are the 48 px of the header | PASS |
| A06 | Out of scope, names | A long name wraps, and its row grows | molecules/ScoreRow.tsx:36, molecules/groups/LeaderboardItem.tsx:20, organisms/groups/GroupMembersPanel.tsx:28 | `min-h-[54px] shrink-0 py-1`, `min-h-[50px] py-1 shrink-0`, `min-h-10 shrink-0`. This closes A04 of the previous report and D16 of the visual one | PASS |
| A07 | Out of scope, names | The name of a group is whole in « Groupes » | molecules/groups/GroupRow.tsx:25 | `font-display text-base leading-[26px] wrap-anywhere`, with no line limit | PASS |
| A08 | Not in the spec | An offer of Cities shows its commodities | lib/trade-draft.core.ts:106, organisms/TradeTray.tsx:35 | `offered: readonly HandCard[] = HAND_CARDS`. The only editable trays, organisms/GameDock.tsx:95 and :163, pass `offered`, so a classic draft still shows no commodity. See Notes | PASS |
| A09 | B13 and B9 | The spec describes what ships | spec.md:59-77 and the sentence under the table of B13 | Failing case: the text says "Fourteen texts are shortened, and two empty states", and the table now holds 13 and 2. "`AccountScreen.test.tsx` requires « invité » in the first one" speaks of the row this diff deleted. The video path of B9 says to tap « Renvoyer le lien », a button that no longer exists. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 22 site files of the two commits | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | Only the word "as" in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B04 | Standards checklist: "a set of more than two visual variants goes through `cva` or a lookup record rather than a conditional expression" | Read in full | `if (length <= LONGEST_TITLE_ON_TWO_LINES) return 'line-clamp-2 text-base leading-6 wrap-anywhere';` at molecules/screen-title.core.ts:7 picks one of three class lists by `if`. Introduced: this branch; Fix size: one file, return a name such as `two-lines` and look its classes up | FAIL (non-blocking) |
| B05 | Standards checklist, the other bullets that apply to a site | Each changed source file read in full | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed f9dfb63eb9ece88aa5532360f4019f3d079429ab --coverage --reporter=verbose --maxWorkers=1` | 0. 200 files, 2268 tests, coverage 100%. Ran: AccountScreen, TradeTray, whole-names, screen-title, trade-draft, shared-surfaces, GroupScreen | PASS |
| C02 | @borso-app/archipel | `test:e2e` | not run: the api is reviewed apart, and the branch's site commits change no `api/` or `domain/` file | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh f9dfb63e…` on screen-title.core.ts, trade-draft.core.ts and account-view.core.ts | 0. 150 mutants killed, 0 survived | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The sign-up shows only the refusal of the way tried last, between the access key and the form | `it('shows only the latest refusal of the sign-up, whichever way was tried')` at organisms/account/AccountScreen.test.tsx:382; `expect(screen.getByRole('alert').textContent).not.toBe(first)`. Probe: `signUp.error` put back, this test is red | PASS |
| D02 | One notice between Google and the access key | none. The two failing cases of A01 and A02 are the missing tests | FAIL (blocking) |
| D03 | The sign-in shows one notice at a time | none. Failing case: `const refusal = signIn.error` put back in organisms/account/PasswordSignInForm.tsx, 939 of 939 stay green. The code of the form is right today. Fix size: one test | FAIL (non-blocking) |
| D04 | The profile shows only the latest result | `it('shows only the latest result on the profile, refusals included')` at organisms/account/AccountScreen.test.tsx:356; `expect(readNotices()).toStrictEqual([translate('refusal.invalid-input')])` | PASS |
| D05 | A group title takes two lines, then three smaller ones past 28 characters | `describe('selectTitleClass')` at molecules/screen-title.core.test.ts:5; `[29, true, 'line-clamp-3 text-sm leading-4 wrap-anywhere']` | PASS |
| D06 | A name is never cut | `it('are the ones that cut a label, a page title or a name of ten letters, and no other')` at molecules/whole-names.test.tsx:60; `expect(cutting.toSorted()).toStrictEqual(FILES_THAT_CUT_A_TEXT.toSorted())` | PASS |
| D07 | The row grows with the name, at the end of a game, in the ranking and in the members | none. Failing case: `h-[54px]`, `h-[50px]`, or `min-h-10` without `shrink-0` put back, 939 of 939 stay green. The code is right today. Fix size: one file | FAIL (non-blocking) |
| D08 | An offer lists its commodities | `it('lists the commodities held, which an offer of Cities can hold')` at lib/trade-draft.core.test.ts:122; `toEqual(['paper', 'coin'])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in the reviewed files | Does it write to a database or keep shared state? | `git show --stat bbaf22317 ba9871cc8` lists no file under `apps/archipel/api` or `apps/archipel/domain`. The new state is one `useState` at organisms/account/AccountScreen.tsx:35 | PASS |

## Blocking findings

- A01 — When Google does not load and the access key is refused, the sign-in and the sign-up show two notices.
- A02 — After a refusal of Google, a refusal of the access key is never shown.
- D02 — No test holds one notice between Google and the access key.

## Non-blocking findings

- A09 — Three sentences of the spec speak of the removed e-mail confirmation or of a wrong count.
- B04 — The three title styles are picked by `if` instead of a lookup.
- D03 — No test holds one notice at a time on the sign-in.
- D07 — No test fails when a row stops growing with a long name.

## Notes

- The spec is incomplete: it does not name the commodities of an offer (A08), and it says "It changes no API, no data and no action". Should it carry one line for it?
- The heights were not measured here. The visual report 0912 read the code before `ba9871cc8`, so its failing rows D14, D15 and D16 need a new look at the screen.
- The conflict of `b1211e6be` in AccountScreen.test.tsx keeps the tests of both sides.

## Verdict: FAIL
