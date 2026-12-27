# Technical validation — Friction inventory of PR #604

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, by design for a kaizen sweep
- Branch: claude/lessons-from-pr-604
- Base: bf210ecb709a5f40bce337d484dd4ce4990fc443
- Run at: 2026-12-27T01:42:21Z
- Round: 2
- Reviewed: 8410b3f08994ebe8d3aa3ab677ccb4dd64204423
- Touched workspaces: `@borso-app/mois-des-darons`, `docs/`

This is round 2 of [report 0134](./technical-validation-2026-12-27-0134.md). It reads `66e2a1778ef0a455cd553ee5d6c74f9600d7e694..HEAD` only, which is the commit `8410b3f08`. No merge sits in that range. The other rows stand in the earlier reports. The commit dismisses no finding.

« What a member can check » is cited as M1 to M8. 0 use cases routed to /visual-validation; out of scope for this report. No browser was opened. « Run » means a temporary test in jsdom, removed since.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | M4 « The button stays live […] whichever way the draft was opened », M7 « When the draft is published meanwhile, the question stays », and the dantotsu « A board stays on the version last shown while that version exists, until the reader picks another » | The version on screen holds when the address names another version | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:33 | `findOpenedBoard(boards.data?.boards ?? [], boardId, boardVersion ?? lastVersion)`: the address wins over the version last shown. Failing case, run: the author opens their draft `own` and presses `Proposer`, which writes `version=attente` in the address (BoardComposer.tsx:83). An admin refuses, the list is read again, and the draft shows while the address still says `attente`. The author opens « Supprimer ce tableau ? ». The board, proposed again from another device and accepted, comes back published at the next reading. The question disappears with no word, and the published version shows. « Supprimer ce composant ? » disappears the same way (run). It also disappears when the next reading holds a new waiting copy (run), the variant of A04 of report 0134 with the address naming `attente`. Blocking because M4 and M7 state the opposite, though nothing is lost. Introduced: pre-existing, on a line this commit rewrites. Fix size: one file, for example no longer letting an address whose version is gone win over the version last shown | FAIL (blocking) |
| A02 | M4, « A board an admin accepts then shows `Publié` » | The sentence added is true | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:82 | `else replaceWith({ ...place, boardVersion: null });`, and the version last shown is then `waiting`, which the accepted board no longer has, so `selectListedFace` picks the published one. See D01 | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, blocking: accepting a board opened on its draft returns to the composer | `8410b3f08` BoardsPage.tsx:34 `const hasMoved = opened?.id !== lastShown?.id \|\| opened?.version !== lastShown?.version;` | PASS |
| R02 | D03, blocking: no test accepts a board opened on its draft | `8410b3f08` BoardsPage.test.tsx:821 | PASS |
| R03 | A04, non-blocking, which the commit says it fixes: the question vanishes after a refusal and a new waiting copy | `8410b3f08` BoardsPage.tsx:34. The case as reported, with no version in the address, is fixed (BoardsPage.test.tsx:810). The case with `version=attente` in the address is A01 | PASS |
| R04 | B03 and D04, non-blocking: the test named « before » did not read the order | `8410b3f08` BoardsPage.test.tsx:835, which replaces the test of `BoardComposer.test.tsx` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `BoardsPage.tsx`, `BoardsPage.test.tsx`, `BoardComposer.test.tsx` | exit 0, nothing printed; the app's `typecheck` also exits 0 | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nE '\bas [A-Za-z]'` on the same files | only `as const`; the other match is a word in a test title | PASS |
| B03 | Standards checklist | `BoardsPage.tsx` read in full, with the blueprint `route-list-page` | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 66e2a1778ef0a455cd553ee5d6c74f9600d7e694 --coverage --reporter=verbose`: 3 files, 69 tests, `BoardsPage.test.tsx` (46), `BoardComposer.test.tsx` (13) and `RootPage.test.tsx` (10). The coverage table is empty (0/0), so this run measured no coverage | 0 | PASS |
| C02 | @borso-app/mois-des-darons | e2e not run: no api/ or domain/ file changed | - | PASS |
| C03 | @borso-app/mois-des-darons | Every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | M4, a board an admin accepts shows `Publié`, opened on its draft | `shows a board published once an admin accepts it, though it opened on its draft`, apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:821: `expect(await screen.findByRole('radio', { name: 'Publié', checked: true })).toBeTruthy()`. With `hasMoved` reduced to the comparison of ids, it fails: no radio « Publié » (run) | PASS |
| D02 | The question stays on a draft that took the place of a refused copy, with no version in the address | `keeps the question open on a draft that took the place of a refused copy`, BoardsPage.test.tsx:810: `expect(screen.getByRole('heading', { name: 'Supprimer ce tableau ?' })).toBeTruthy()`. It fails on the same change (run) | PASS |
| D03 | The waiting save leaves before the deletion | `sends the name still being typed before the deletion`, BoardsPage.test.tsx:835: `expect(requests.map(({ method }) => method)).toEqual(['PUT', 'DELETE'])`. With `onConfirm();` removed from `DeleteBoardButton.tsx`, it fails on `['DELETE', 'PUT']` (run) | PASS |
| D04 | M4 and M7, « whichever way the draft was opened »: the draft is shown while the address still names the copy that was refused | (none found). The cases at BoardsPage.test.tsx:777 cover the address `brouillon` and no version. The missing case is that of A01 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and kept state | Any in the revision? | `git diff 66e2a1778ef0a455cd553ee5d6c74f9600d7e694..HEAD` changes no file under `api/`, `domain/` or `infra/`. The one state is `const [lastShown, setLastShown] = useState<OpenedBoard \| null>(null);` (BoardsPage.tsx:30), local to the page | PASS |

## Blocking findings

- A01 — After a proposal made on this device is refused, the address still names `attente`, and the open question on the draft vanishes when the board is published or proposed again from another device.
- D04 — No test opens the question on a draft while the address names a version that is gone.

## Non-blocking findings

None.

## Notes

None.

## Verdict: FAIL
