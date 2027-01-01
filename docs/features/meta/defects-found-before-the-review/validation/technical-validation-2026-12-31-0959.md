# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: b5c217b204efdb3996c5a857277edd8021f6c0ca
- Run at: 2026-12-31T10:09:00Z
- Round: 1
- Reviewed: 048ddaed881fc0d758c4c701a1a41333b577c169
- Touched workspaces: @borso-app/talos, @borso-app/borso-fr, @borso-app/borsouvertures, `docs/`

This is a round 1 on the revision made since [`0915`](./technical-validation-2026-12-31-0915.md), a round 2 that passed. It reads `b5c217b20..048ddaed8`, two commits with no merge. The other rows of the inventory stand in the earlier reports. No commit message dismisses a finding.

The inventory sends the revision to two specs: [`sends-that-carry-their-subject`](../../sends-that-carry-their-subject/spec/spec.md) (row 09), which gains behaviour 23, and [`bottom-bars-placed-by-css`](../../../pragma/bottom-bars-placed-by-css/spec/spec.md) (row 10), whose behaviour 7 changes. The rows come from them.

The figures were measured in Chromium on the production builds of Talos and Borso.fr. The slide of the page was made by replacing `offsetTop` and `height` of `visualViewport`. No iPhone was driven. "Red" means the test failed here once the code it holds was undone.

0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

`organisms/` stands for `apps/talos/site/src/components/organisms/`.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Sends, behaviour 23 | "The message of the last gesture stands under the way back" | organisms/ToastViewport.tsx:22 | `[body:has([data-bottom-buttons])_&]:top-[calc(4rem+env(safe-area-inset-top))]` counts from the top of the screen and ignores `--offline-banner-height` (3.25rem, AppShell.tsx:42), which pushes the way back down. **Failing case, run:** 375 x 667, `/proposals/2026-12-31-relance-acme`, connection cut, tap `Accepter`. « Échec de la décision » stands at 64 to 118 px and « Retour » at 60 to 104 px, so a tap in the middle of « Retour » lands on the message. A failure has no end date (`danger: null`, toast.core.ts), so it stays until it is closed, and it was still there after 8 s. The same at 390 x 844. A draft read offline does it too for « Copié ». Online, « Retour » is free (8 to 52 px). At the former place, the message was at 541 to 595 px and « Retour » was free. Introduced: this branch. Fix size: one line | FAIL (blocking) |
| A02 | Sends, behaviour 23 | "so it covers none of the buttons at the foot of the page", on the page of a proposal | organisms/ProposalDecisionForm.tsx:92 | `<div data-bottom-buttons …>`. Accept one proposal, open the next: message at 64 to 148 px, `Refuser` and `Accepter` at 514 to 558 px (375 x 667). Free too at 375 x 553, 320 x 568, 667 x 375 and 1280 x 720 | PASS |
| A03 | Sends, behaviour 23 | The same, on the page of a draft | organisms/DraftView.tsx:91 | `<div data-bottom-buttons className="grid grid-cols-2 gap-2 shrink-0">`. Free on the four upright and wide sizes. **Failing case, run:** 667 x 375, the draft « Relance du devis », page scrolled to its end (137 px), tap `Copier` → the message at 64 to 118 px covers `Copier` and `Envoyé`, at 71 to 115 px. It lasts 4 s and both are free at a scroll of 0 to 100 px, so nobody is blocked. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| A04 | Bars, behaviour 7 | "In every site, an element held on the screen is `pinned` and takes the slide of the page back", now for the settings of Mondrian | apps/borso-fr/site/src/components/organisms/StudioRail.tsx:29 | `'pinned top-0 right-0 left-0 …`. Page slid by 79 then 237 px at 375 x 667: `translate` is `0px 79px`, then `0px 237px`, on the drawer and on its button alike, so they keep their distance | PASS |
| A05 | Commit message | "They open with `transform`, so `pinned` owns `translate`" | apps/borso-fr/site/src/art/mondrian/mondrian-labels.core.ts:51 | `'[transform:none]'` and `'[transform:translateY(-101%)] max-atelier-desk:invisible'`, with `transition-[transform,visibility]`. The drawer is at -35 px 150 ms after the tap and at 0 once open. Closed on a slid page, it is hidden above the glass. At 1280 x 720 it is `sticky`, with `translate` and `transform` at `none` | PASS |
| A06 | Bars, behaviour 7, amended | "While a field is typed in on a phone, no `pinned` element takes the slide back, whatever edge holds it" | packages/shared/styles/pinned.css:32 | `@variant while-typing { translate: none; }`, the same in the `:modal` rule. Unchanged by this diff. The spec now says what the code did | PASS |
| A07 | Bars, behaviour 7, amended | `les-filles.html` is the one exception left | apps/borso-fr/site/family/les-filles.html:71, :89 | A search of the sites finds `fixed` in a class nowhere, and `position: fixed` in these two rules and in `motion.setup.ts:20` of Borsouvertures, which `0915` described in its notes | PASS |
| A08 | Inventory row 10 | The dantotsu follows the code | docs/dantotsus/the-tab-bar-moved-by-the-script-that-placed-it.md, *Eradication* | The sentence on `StudioRail.tsx` is gone, as its `fixed` is | PASS |

## Round-1 findings

The finding `0915` left open.

| # | Earlier row | Fixed by | Verdict |
|---|---|---|---|
| R01 | B01, R11 (non-blocking): the ADR misses the row *Name* | `048ddaed8` docs/adr/2026-12-30T1815-shiki-and-diff2html-draw-the-code-of-a-kaizen-page.md:23, ``Name, as its documentation installs it | `shiki` | `diff2html` `` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 12: "the reason on a disable comment is a claim about that line which a reader can check" | the two comments in the changed files | StudioRail.tsx:28 drops the rule it no longer needs and keeps the measured reason of the other. ToastViewport.tsx:21 is unchanged, and behaviour 7 names its exception | PASS |
| B02 | Standards checklist, the other `reviewer` bullets | the five changed source files read in full | No new text, effect, query or prop. The two class strings of the drawer stay in a lookup record | PASS |
| B03 | Assertions are `as const` or `as unknown`, and no `any` | `grep -nw any` and `grep ' as '` on the five files | Two `as const satisfies`, StudioRail.tsx:39 and :45, and no `any` | PASS |
| B04 | Lint and gates | `oxlint` on the changed folders, then `node --import ./scripts/typescript-resolve.mjs scripts/gates/run.ts` | Both exit 0, `[stylesheet-contents] 4187 read, 4187 hold` | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing for this range, so the core tests were run here. `<base>` is the `Base:` line.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed <base> --coverage --reporter=verbose`, 221 tests in 20 files, with `ToastViewport`, `DraftView`, `ProposalView` and `ProposalDecisionForm` | 0 | PASS |
| C02 | @borso-app/borso-fr | the same command, 47 tests in 4 files, with `mondrian-labels.core` and `StudioRail`, coverage 100 % | 0 | PASS |
| C03 | @borso-app/borsouvertures | the same command, 6 tests in `styles/tokens.test.ts` | 0 | PASS |
| C04 | e2e | not run: no api/ or domain/ file changed | – | PASS |
| C05 | `*.utils.ts` | Each one of the three applications has its test beside it, by a search | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Sends 23: on a page with buttons at its foot, the message is placed from the top | `it('stands under the way back, away from the buttons at the foot of a page')`, ToastViewport.test.tsx:57, `expect(forButtons.map(…)).toEqual(['bottom', 'top'])`. Red | PASS |
| D02 | Sends 23: the page of a proposal is such a page | `it('opens the one card with its decision buttons, and one tap decides it')`, ProposalView.test.tsx:123, `expect(findButton(tree, 'Refuser')?.closest('[data-bottom-buttons]')).not.toBeNull()`. Red | PASS |
| D03 | Sends 23: the page of a draft is such a page | `it('marks a draft sent, goes back to the list, and puts it back from the toast')`, DraftView.test.tsx:107, the same assertion on `Copier`. Red | PASS |
| D04 | Sends 23: the message leaves the way back free, offline too | (none found) D01 reads class names and never the banner. The case is A01 | FAIL (blocking) |
| D05 | Bars 7: the drawer of Mondrian is `pinned` | `lint-rules/fixed-is-pinned.test.js`, the `errors: fixed` cases. The comment that exempted the drawer is gone, so the rule now reads it | PASS |
| D06 | Bars 7: opening the drawer leaves `translate` to `pinned` | `describe('selectRailClassName')`, mondrian-labels.core.test.ts:39, `toBe('[transform:none]')` and `toBe('[transform:translateY(-101%)] max-atelier-desk:invisible')`. Red | PASS |
| D07 | Bars 7, amended: while typing, a `pinned` element that is not a dialog does not take the slide back | (none found) **Run:** with `@variant while-typing { translate: none; }` taken out of the `pinned` utility (pinned.css:32), the 13 tests of `bottom-bars.browser.test.ts` and the 14 of `packages/shared` on styles and page slide all pass. The quick add bar of Talos would then be lowered by the slide while its field is typed in, towards the keyboard. The test at bottom-bars.browser.test.ts:203 opens a `dialog`, which the `:modal` rule holds. Introduced: the claim is of this branch, the code is older. Fix size: one test | FAIL (blocking) |
| D08 | Borsouvertures: nothing but the points in flight and the top strip is held on the window | `it('fixes nothing to the window but the points in flight and the unseen strip of the top, …')`, tokens.test.ts:112, whose search now reads `(?:fixed\|pinned)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | No. `git diff --stat` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under an `api/` | PASS |

## Blocking findings

- A01, D04 — In Talos, offline, the message of a failed decision covers « Retour » until it is closed.
- D07 — No test holds the sentence the bars spec gains: a `pinned` element that is not a dialog stops following the glass while a field is typed in.

## Non-blocking findings

- A03 — On a phone held sideways, a short draft scrolled to its end has `Copier` and `Envoyé` under the message for 4 s.

## Notes

- Once a proposal is accepted on its own page, that page has no button at its foot, and the message goes back to the bottom of the screen (511 to 595 px at 375 x 667). It covers no button there. Behaviour 23 says "the page of a proposal" without that case. Should it say "a proposal to decide"?
- The message now covers other controls than those of the foot. On a draft, online, it lies over the link of the recipient (64 to 108 px at 375 x 667) for 4 s. At 320 x 568 it covers the middle of the tabs « Pourquoi » and « Brouillon » of the next proposal for 6 s. The spec speaks of the foot alone. Is that wanted?
- `ProposalDecisionForm` also sits in the sheet of a learning, so an open sheet moves the message of the page behind it to the top. A failure goes inside the sheet, as before.
- With the marks and classes of the message undone, `DraftView.test.tsx` also timed out once in `drops names until the message shows a line`. It passed in the run of C01 and in two more runs on the branch.
- Each probe put its file back, the probe scripts were deleted, both servers were stopped, and `git status` was clean before this report. Mutation was not run, because the session and CI run it.

## Verdict: FAIL
