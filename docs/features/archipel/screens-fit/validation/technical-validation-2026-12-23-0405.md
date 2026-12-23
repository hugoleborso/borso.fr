# Technical validation — Every Archipel screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/serene-ptolemy-trx06m
- Base: 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10
- Run at: 2026-12-23T04:24:21+00:00
- Round: 2
- Reviewed: 2111f7c1349eb784c3d4e7d249734a3be4d8d4aa
- Touched workspaces: @borso-app/archipel (site only)

This round reads `git diff 8311f3d8..2111f7c1 -- apps/archipel` and re-checks the six FAIL rows of [round 1](./technical-validation-2026-12-23-0300.md). No commit message dismisses a finding. The spec did not change since round 1.
Browser-only claims stay with /visual-validation: the fit of the changed rows at both sizes, the seam, and the keyboard inside the rules viewer. They are out of scope for this report.
Paths are relative to `apps/archipel/site/src/` unless they start at the root. `organisms/`, `molecules/` and `atoms/` stand for the folders of `components/`.

"Probe" means the code was changed to break the claim, the tests of `organisms/groups`, `organisms/account`, `organisms/history` and `SettingsScreen` were run (74 green unbroken), and the file was restored.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D05, the replay button on « Parties » | `24d4409d` organisms/groups/GroupScreen.test.tsx:209, after the tap on the second tab: `expect(document.body.textContent).toContain(translate('start.again'))`. Probe: the label drawn on the ranking tab only, 1 of 74 red | PASS |
| R02 | D08, « Quitter le groupe » in the sheet | `24d4409d` organisms/groups/GroupScreen.test.tsx:228 `expect(sheet?.textContent).toContain(translate('members.leave'))`. Probe: label removed, 1 of 74 red | PASS |
| R03 | D19, one notice after a sign-up | `24d4409d` organisms/account/AccountScreen.test.tsx:210 `expect(screen.getAllByRole('status')).toHaveLength(1)`. Probe: the reminder stacked on the welcome, 1 of 74 red | PASS |
| R04 | D22, lists as positioned parents | `24d4409d` organisms/groups/GroupScreen.test.tsx:200, 210 and 227, organisms/history/GameSummaryScreen.test.tsx:151, each `.toContain('relative')`. Four probes, one per list (ranking, games, members, key moments), each 1 of 74 red | PASS |
| R05 | B04, the reason on the scroll area of `ScreenView` | `24d4409d` atoms/ScreenView.tsx:20 `scrolls the list of the groups screen, and keeps the last button within reach on a phone shorter than 667 px` | PASS |
| R06 | D32, closing the members sheet and the summary sheet | `24d4409d` organisms/groups/GroupScreen.test.tsx:236 and organisms/history/GameSummaryScreen.test.tsx:211, each `expect(document.querySelector('[role=dialog]')).toBeNull()`. Probes: each `onDismiss` made a no-op, 1 of 74 red each | PASS |

## A. Correctness vs spec

Only the claims the new diff touches.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1 | The viewer still holds the title, seven rules and the close button, in `data-text-viewer`, full screen | organisms/RulesViewer.tsx:26-56 | `<dialog ref={openAsModalDialog}`, `fixed inset-0 h-full max-h-none w-full max-w-none`, `<ol data-text-viewer` | PASS |
| A02 | B3 | « Parties » holds the games alone, in one scrolling list | organisms/groups/GroupScreen.tsx:181-201 | `<ul … className="relative flex min-h-0 flex-1 flex-col gap-[5px] overflow-y-auto" aria-label={t('group.games')}`; the heading `games.all` is gone from both catalogues | PASS |
| A03 | B6 | The key moments still scroll alone | molecules/history/KeyMomentRow.tsx:19 | `flex min-h-10 shrink-0 items-center`, so a row of two lines is not squeezed in the list | PASS |
| A04 | B11 | A group shows its name | molecules/groups/GroupRow.tsx:25 | `font-display line-clamp-2 text-base leading-[26px] wrap-anywhere` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 24 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | Only the word "as" in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, on the lines this diff changes | The diff read against the `reviewer` bullets that apply to a site | No finding. `openAsModalDialog` follows `ref-callback-browser-api`, and closes the dialog on release | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core --changed 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10 --coverage --reporter=verbose --maxWorkers=2` | 0. 47 files, 380 tests, coverage 100 %. Ran: GroupScreen, AccountScreen, GameSummaryScreen, SettingsScreen, VictoryScreen, JoinScreen, GroupRow, shared-surfaces, modal-dialog.adapter, bot-names, i18n-names | PASS |
| C02 | @borso-app/archipel | `test:e2e` | not run: no `api/` or `domain/` file changed | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10 apps/archipel` | 0. `modal-dialog.adapter.ts`, 2 mutants of 2 killed | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

Only the claims the new diff touches. The round-1 coverage rows are R01 to R04 and R06.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: the viewer opens full screen, and closes from its button, from Escape and from the browser's own close | `opens the seven rules in a full-screen text viewer …` in organisms/SettingsScreen.test.tsx; `expect(showModal).toHaveBeenCalledOnce()` :119. Probe: a plain `open` in place of the modal call, 1 of 74 red | PASS |
| D02 | B3: « Parties » holds one list and no heading | organisms/groups/GroupScreen.test.tsx:194; `expect(document.querySelectorAll('h2')).toHaveLength(0)` | PASS |
| D03 | B11: the name of a group takes two lines before it is cut | molecules/groups/GroupRow.test.tsx:49 `expect(classesOf('Les Bâtisseurs')).toContain('line-clamp-2')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this diff | Does it write to a database or keep shared state? | `git diff --name-status` lists only files of `apps/archipel/site/`, and the diff adds no module-level state | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The spec is incomplete. It does not name these changes, which answer the visual report of 03:20: names on two lines in the ranking, the end of a game, the summary, the invitation and the replay log, the centred title of the end of a game, the paper drawn once on a desktop, and the rules as a native modal dialog. Its *Out of scope* still says the lobby, the end of a game and the replay do not change.
- No real browser ran in this review. The tests stub `showModal`, so they show that the modal opens and closes, not that Tab stays inside it.

## Verdict: PASS
