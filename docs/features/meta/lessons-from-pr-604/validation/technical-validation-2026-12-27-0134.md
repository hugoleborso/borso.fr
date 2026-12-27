# Technical validation — Friction inventory of PR #604

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, by design for a kaizen sweep
- Branch: claude/lessons-from-pr-604
- Base: bf210ecb709a5f40bce337d484dd4ce4990fc443
- Run at: 2026-12-27T01:37:04Z
- Round: 1
- Reviewed: 66e2a1778ef0a455cd553ee5d6c74f9600d7e694
- Touched workspaces: `@borso-app/mois-des-darons`, `docs/`

This is round 1 on the revision made since [the last report, which passed](./technical-validation-2026-12-27-0128.md). It covers `66e2a1778`, the only commit since that changes code. No merge sits above the base. The other rows stand in the reports [0045](./technical-validation-2026-12-27-0045.md), [0052](./technical-validation-2026-12-27-0052.md), [0118](./technical-validation-2026-12-27-0118.md) and [0128](./technical-validation-2026-12-27-0128.md).

« What a member can check » is cited as M1 to M8. 0 use cases routed to /visual-validation; out of scope for this report. No browser was opened. « Run » means a temporary test in jsdom, removed since.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 21, M4 | The question on a board stays when the draft is published under it, whichever way it was opened | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:32 | `const versionOpenedOn = isStillOpen ? getVersionAddressName(firstShown.version) : null;` then `boardVersion ?? versionOpenedOn`. With the address naming no version, the draft stays on screen | PASS |
| A02 | M7, and A03 of report 0128 | After `Supprimer` on a component of a draft published meanwhile, the author sees their draft without it | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:36 | Run from the list, the exact case of A03: the address ends on `?ecran=tableaux&tableau=own`, the field « Nom » shows, no « Modifier » is left, and the one request is `PUT /api/boards/own` with `"components":[]` | PASS |
| A03 | Dantotsu, « A board stays on the version it opened on until the reader picks another », and what accepting shows | Accepting a board shows it published | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:86 | Failing case, run: an admin opens their own draft `own` from the list, presses `Proposer`, then `Accepter` on the copy that waits, which `custom-boards/spec/spec.md:87` allows. The screen returns to the composer on « Ma version ». With `?? versionOpenedOn` removed, which is how the version was chosen before this commit, the same run shows « Publié ». `replaceWith({ ...place, boardVersion: null })` asks for the default version, and null now means the first version shown, here the draft. The existing test `publishes what an admin accepts, and shows it published` (BoardsPage.test.tsx) misses it, because it opens on `attente`. Introduced: this branch. Fix size: one file, for example remembering the last version shown and not the first, which also covers A04 | FAIL (blocking) |
| A04 | Row 21, same sentence of the dantotsu | The version shown never moves under an open question | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:39 | Failing case, run: the author opens their board while it waits, with no version in the address. The list read again holds it as refused, so « Ma version » shows. They open « Supprimer ce tableau ? ». The list read again holds a new waiting copy, sent from another device. The question disappears with no word. `if (isAnotherBoard) setFirstShown(opened);` keeps `waiting` as the version to return to, though the draft has been on screen since. Non-blocking: it takes two changes from elsewhere on one open screen, and nothing is lost. Introduced: pre-existing. Fix size: one file, the same as A03 | FAIL (non-blocking) |
| A05 | Commit message | « both writes are removed » | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:59 | `openInPlace({ ...place, componentId: openedId });`, and `onAsk` is gone from `DeletionButton`, `DeleteBoardButton` and `BoardComposer` | PASS |
| A06 | Composer, a name being typed when the board is deleted | The waiting save leaves before the deletion | apps/mois-des-darons/site/src/components/organisms/DeleteBoardButton.tsx:32 | `onConfirm(); deletion.mutate(undefined, { onSuccess: onDeleted });`. Run: the requests are `PUT`, then `DELETE` | PASS |
| A07 | Row 23 | The no-op rests on `a-bash-rewrite-auto-mode-would-not-run` | docs/dantotsus/a-bash-rewrite-auto-mode-would-not-run.md | The file exists, and `lessons-from-pr-534/inventory.md:31` records the same fact: « auto mode refuses a call a hook changed » | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 6 .tsx files of the revision>` | exit 0, nothing printed; the app's `typecheck` also exits 0 | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nE '\bas [A-Za-z]'` on the same files | only `as const`; the other match is a word in a test title | PASS |
| B03 | « `reviewer` checks that a test name states the behaviour and the condition » (10-testing) | The four changed source files and the changed tests read | `it('saves a name still being typed before it deletes the board'` at apps/mois-des-darons/site/src/components/organisms/BoardComposer.test.tsx:313 checks the save and not the « before ». See D04. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B04 | Standards checklist, the other bullets | `BoardsPage.tsx`, `BoardComposer.tsx`, `DeleteBoardButton.tsx`, `DeletionButton.tsx` read in full, with the blueprint `route-list-page` | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed bf210ecb709a5f40bce337d484dd4ce4990fc443 --coverage --reporter=verbose`: 6 files, 110 tests, `BoardsPage.test.tsx` (43) and `BoardComposer.test.tsx` (14) included. The coverage table is empty (0/0), so this run measured no coverage | 0 | PASS |
| C02 | @borso-app/mois-des-darons | e2e not run: no api/ or domain/ file changed | - | PASS |
| C03 | @borso-app/mois-des-darons | Every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing | PASS |
| C04 | docs/knowledge | `python3 scripts/knowledge-triggers.py check`: 198 entries, each with a trigger | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | M4, the button stays live and pressing it says why, with the version named in the address or not | `says that a board is published when that happens while the question is open, on version %s of the address`, apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:778: `toBe('Un tableau publié ne se supprime pas.')`. With the remembered version removed, the `null` case fails: no button « Supprimer » (run) | PASS |
| D02 | M7, the question on a component stays, and the author then sees their draft without the component | `keeps the question on a component open when the draft is published meanwhile`, BoardsPage.test.tsx:798: `expect(await screen.findByLabelText('Nom')).toBeTruthy()` and `expect(screen.queryByRole('button', { name: /^Modifier/u })).toBeNull()`. It fails on the same removal (run) | PASS |
| D03 | Accepting a board opened on its draft shows it published | (none found). `publishes what an admin accepts, and shows it published` opens on `attente` only. The missing test is the case of A03 | FAIL (blocking) |
| D04 | The waiting save leaves before the deletion | `saves a name still being typed before it deletes the board`, BoardComposer.test.tsx:313: `expect(saved.map(({ name }) => name)).toEqual(['Il dort'])`. With `onConfirm();` removed from `DeleteBoardButton.tsx`, the requests become `DELETE`, then `PUT`, and the test stays green (run), because the composer also saves when it leaves the screen. Non-blocking: the code is right (A06), and the inventory does not name this behaviour. Fix: assert the order of the two requests | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Any in the revision? | `git log --first-parent --no-merges --name-only --format= bf210ecb709a5f40bce337d484dd4ce4990fc443..HEAD` lists no file under `api/`, `domain/` or `infra/`. The state added is a `useState` of one page, with no module-level variable | PASS |

## Blocking findings

- A03 — An admin who proposes and accepts their own board, opened on its draft, lands back in the composer and no longer on the published board.
- D03 — No test accepts a board that was opened on its draft.

## Non-blocking findings

- A04 — The question on a draft still vanishes when the board was opened as waiting, was refused, and is proposed again from another device.
- B03, D04 — The test named « before it deletes the board » stays green when the save leaves after the deletion.

## Notes

- The inventory does not say which version shows after an admin accepts. The behaviour comes from the test title quoted in A03 and from the `boardVersion: null` the page writes. Should *What a member can check* name it, since this revision touches it?

## Verdict: FAIL
