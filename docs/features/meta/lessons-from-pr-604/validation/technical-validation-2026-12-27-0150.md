# Technical validation — Friction inventory of PR #604

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, by design for a kaizen sweep
- Branch: claude/lessons-from-pr-604
- Base: 8410b3f08994ebe8d3aa3ab677ccb4dd64204423
- Run at: 2026-12-27T01:47:12Z
- Round: 1
- Reviewed: 03ae295c882fb2d084df09319491f409476ac601
- Touched workspaces: `@borso-app/mois-des-darons`, `docs/`

This is round 1 on the revision made since [report 0142](./technical-validation-2026-12-27-0142.md), a round 2 that failed. It reads `8410b3f08..HEAD`, which is the commit `03ae295c8`. No merge sits in that range. The other rows stand in the earlier reports. A01 and D01 re-check the two blocking findings of report 0142. The commit dismisses no finding.

« What a member can check » is cited as M1 to M8. 0 use cases routed to /visual-validation; out of scope for this report. No browser was opened. « Run » means a temporary test or a temporary change of the code, in jsdom, removed since.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | M4 « The button stays live […] whichever way the draft was opened », and blocking finding A01 of report 0142 | An address that names a version now gone no longer moves the page off the draft shown | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:32 | `const askedVersion = isStillOpen ? getVersionAddressName(lastShown.version) : boardVersion;`: the address is read only while the board is not yet the one last shown. Run, from an address naming `attente`: refused, question opened, published from another device, `Supprimer` pressed. The alert reads « Un tableau publié ne se supprime pas. » | PASS |
| A02 | M7 « When the draft is published meanwhile, the question stays, and the author then sees their draft without the component » | The same holds for the question on a component | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:32 | Same line. Run: `Proposer` pressed here, refused, « Supprimer ce composant ? » opened, proposed again, then published. The question stayed through both readings, and `Supprimer` left the draft without the component | PASS |
| A03 | Dantotsu, « moves only when the reader picks one » | A pick moves the page | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:49-51 | `onVersionChange: (version: BoardVersion) => {` `setLastShown({ id: opened.id, version });` `replaceWith({ ...place, boardVersion: getVersionAddressName(version) });` | PASS |
| A04 | Dantotsu, « or when that version is gone », and M4 « A board an admin accepts then shows `Publié` » | A version that is gone gives way to the listed one, and the page then holds that one | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:34-35 | `const hasMoved = opened?.id !== lastShown?.id \|\| opened?.version !== lastShown?.version;` `if (hasMoved) setLastShown(opened);`. An admin decides only on the waiting version (`version === 'waiting'`, board-actions.core.ts:38), which an acceptance removes | PASS |
| A05 | Dantotsu, « The address names a version when a board opens » | A board closed then opened again starts from its address, not from the version last shown | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:31 | `const isStillOpen = lastShown?.id === boardId;`, and closing sets `lastShown` to `null` through line 35. Run: « Ma version » picked, `Retour`, the same row opened again. « Publié » is checked | PASS |
| A06 | Inventory row 21, « Four fixes left it two holders, the address and the page » | The count and the cause are true | docs/features/meta/lessons-from-pr-604/inventory.md:29 | The four are `186107a61`, `9dd266685`, `66e2a1778` and `8410b3f08`, by their messages | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `BoardsPage.tsx` and `BoardsPage.test.tsx` | exit 0, nothing printed; the app's `typecheck` also exits 0 | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nE '\bas [A-Za-z]'` on the same files | only `as const`; the other match is a word in a test title | PASS |
| B03 | Standards checklist | `BoardsPage.tsx` read in full against every `reviewer` bullet, with the blueprint `route-list-page` | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 8410b3f08994ebe8d3aa3ab677ccb4dd64204423 --coverage --reporter=verbose`: 2 files, 61 tests, `BoardsPage.test.tsx` among them. The coverage table is empty (0/0), so this run measured no coverage | 0 | PASS |
| C02 | @borso-app/mois-des-darons | e2e not run: no api/ or domain/ file changed | - | PASS |
| C03 | @borso-app/mois-des-darons | Every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | M4, the draft is shown while the address names the refused copy, then the board is published or proposed again. Blocking finding D04 of report 0142 | `a draft shown since its copy was refused, on version %s of the address` › `keeps its question open when the board is %s from another device`, apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:829: `expect(screen.getByRole('heading', { name: 'Supprimer ce tableau ?' })).toBeTruthy()` (line 834). With the address winning again, both `attente` cases fail (run) | PASS |
| D02 | M7, the question on a component | `keeps the question on a component open when the draft is published meanwhile`, BoardsPage.test.tsx:798: `expect(await screen.findByLabelText('Nom')).toBeTruthy()`. It opens the draft with no version in the address. The version is chosen on one line for both questions, and D01 holds that line for `attente` | PASS |
| D03 | A reader who picks a version gets it, though the page holds another | `goes to the copy that waits once its author picks it`, BoardsPage.test.tsx:838: `expect(screen.getByRole<HTMLInputElement>('radio', { name: 'En attente' }).checked).toBe(true)`. Without `setLastShown` in `onVersionChange`, it fails for both addresses, as do three older tests (run) | PASS |
| D04 | M4, a board an admin accepts shows `Publié` | `shows a board published once an admin accepts it, though it opened on its draft`, BoardsPage.test.tsx:849: `expect(await screen.findByRole('radio', { name: 'Publié', checked: true })).toBeTruthy()` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and kept state | Any in the revision? | `git diff 8410b3f08994ebe8d3aa3ab677ccb4dd64204423..HEAD --stat` lists no file under `api/`, `domain/` or `infra/`. The one state is `useState<Pick<OpenedBoard, 'id' \| 'version'> \| null>(null)` (BoardsPage.tsx:30), local to the page | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- No UNVERIFIABLE row.

## Verdict: PASS
