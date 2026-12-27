# Technical validation — Friction inventory of PR #604

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, by design for a kaizen sweep
- Branch: claude/lessons-from-pr-604
- Base: 8b2284a97e42c75f9effc1898f340e212c7ea855
- Run at: 2026-12-27T01:20:41Z
- Round: 1
- Reviewed: 33a516907f5f07cd6dba96c4ce978f7e72210f97
- Touched workspaces: `@borso-app/mois-des-darons`, `docs/`

This is round 1 on the revision made since [the last report, which passed](./technical-validation-2026-12-27-0052.md). It covers `186107a61`, the only commit since that changes code. The other rows stand in the reports [0045](./technical-validation-2026-12-27-0045.md) and [0052](./technical-validation-2026-12-27-0052.md).

`main` was merged in above the base (`33a516907`), with no conflict resolution (`git show --cc` is empty). The files come from `git log --first-parent --no-merges`, so what PR #605 brought was not reviewed.

« What a member can check » is cited as M1 to M8. 0 use cases routed to /visual-validation; out of scope for this report. The browser recheck of D1 belongs to that skill and is not claimed here.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 21, M4 | The question on a board stays when the draft is published under it, « whichever way the draft was opened » | apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx:114 | `onAsk={() => { saveWaiting(); onVersionChange('draft'); }}`. The page answers with `replaceWith({ ...place, boardVersion: getVersionAddressName(version) })`, whatever the address held. `canCompose` needs `version === 'draft'`, so the version written is the one shown | PASS |
| A02 | M1, M2 | Writing the version changes neither the closing nor Back | apps/mois-des-darons/site/src/lib/navigation.store.ts:47 | `window.history.replaceState(window.history.state, …)` keeps the `above` mark. Probe run: opened from the list, a deletion ends on `?ecran=tableaux`; opened from the ranking, on `?ecran=classement` | PASS |
| A03 | Dantotsu of row 21 | « Both deletions read "already gone" as deleted, through the one function that reads an answer » | apps/mois-des-darons/site/src/lib/api.client.ts:33 | `if (code !== acceptedRefusal) throw new ApiError(response.status, code);`, called with `'board-not-found'` (boards.queries.ts:148) and `'task-not-found'` (tasks.queries.ts:108). Every other caller passes nothing, so any refusal still throws. No code still uses `refuseUnlessDeleted` or `isRefusedWith` | PASS |
| A04 | Row 22 | The JSON answer of `/oauth/authorize` is already covered by a knowledge entry | docs/knowledge/better-auth-1-7-differs-from-the-servers-it-replaced.md:46 | « `/oauth/authorize` answers Node's `fetch` with JSON and not a redirect. » | PASS |
| A05 | Row 21, its cause (« The address named no version, and the version shown by default moved ») | The other question over the same draft, « Supprimer ce composant ? », still goes with no word | apps/mois-des-darons/site/src/components/organisms/ComponentEditor.tsx:53, apps/mois-des-darons/site/src/routes/BoardsPage.tsx:49 | Failing case, run: open `own` with no version in the address, open a component, tap its bin, then the list read again holds the board as published. The question and the editor disappear, and the published component shows in their place. With `version=brouillon` in the address the question stays. `<DeletionButton …>` there has no `onAsk`, and `openInPlace({ ...place, componentId: openedId })` carries the missing version along. Non-blocking: row 21 and M4 name the board's question alone, and the draft is not lost. Introduced: pre-existing. Fix size: one file, for example writing the version when a component is opened | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 9 .ts and .tsx files of the revision>`, with the rules `main` brought | exit 0, nothing printed; the app's `typecheck` also exits 0 | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nE '\bas [A-Za-z]'` on the same files | only `as const`; the other match is a word in a test title | PASS |
| B03 | Standards checklist | `DeletionButton.tsx`, `BoardComposer.tsx`, `DeleteBoardButton.tsx`, `api-failure.core.ts`, `api.client.ts`, `boards.queries.ts` read in full, `tasks.queries.ts` on its changed lines, which only swap the function called | No finding. The failure body is still parsed with Zod, the accepted code is typed `CompetitionRefusalCode`, and `onAsk` is a callback and not one more boolean | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 8b2284a97e42c75f9effc1898f340e212c7ea855 --coverage --reporter=verbose`: 27 files, 239 tests, coverage 100%, `BoardsPage.test.tsx`, `BoardComposer.test.tsx`, `TasksPage.test.tsx` and `api-failure.core.test.ts` included | 0 | PASS |
| C02 | @borso-app/mois-des-darons | e2e not run: no api/ or domain/ file changed | - | PASS |
| C03 | docs/knowledge | `python3 scripts/knowledge-triggers.py check`, after the merge: 198 entries, each with a trigger | 0 | PASS |
| C04 | @borso-app/mois-des-darons | Every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing | PASS |
| C05 | Lockfile | The merge changed `pnpm-lock.yaml` in the importer `packages/shared` alone, by three additions. No resolved version of an app moved, so no full core run was needed | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | M4, the button stays live and pressing it says why, the draft opened with its version named or not | `says that a board is published when that happens while the question is open, on version %s of the address`, apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:775, on `'brouillon'` and `null`: `await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }))`, then `toBe('Un tableau publié ne se supprime pas.')`. With the `onVersionChange('draft')` line removed, the `null` case fails: no button « Supprimer » (run) | PASS |
| D02 | M1, a board already deleted elsewhere closes on the press, through the merged function | `closes a board already deleted from another device, as after a deletion`, BoardsPage.test.tsx:796: `expect(window.location.search).toBe('?ecran=tableaux')` | PASS |
| D03 | M8, the same for a task | `closes the detail of a task already deleted from another device, as after a deletion`, apps/mois-des-darons/site/src/routes/TasksPage.test.tsx, green in C01. It reaches `refuseUnlessAccepted(response, 'task-not-found')` | PASS |
| D04 | M6, any other refusal keeps the question open and says why | `keeps a board an admin published in the meantime`, BoardsPage.test.tsx:756: a 409 `board-published`, then `toBe('Un tableau publié ne se supprime pas.')` | PASS |
| D05 | Closing the question deletes nothing, and a deletion goes back to the list | `deletes a board once it is confirmed, and goes back to the list`, BoardsPage.test.tsx:741: `expect(requests).toEqual([])` after `Fermer`, then `toBe('?ecran=tableaux')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Any write path in the revision? | `git diff --name-only 8b2284a97..HEAD -- apps/mois-des-darons/api apps/mois-des-darons/domain infra` prints nothing | PASS |
| E02 | Order of the last save and the deletion, now sent at two moments | Can the deletion pass the save? | Both mutations carry `scope: nameWriteQueue(boardId)` (boards.queries.ts), so they run one after the other. Probe run: a name typed, then the bin, then `Supprimer`, sends `["PUT","DELETE"]` | PASS |

## Blocking findings

None.

## Non-blocking findings

- A05 — « Supprimer ce composant ? », open on a draft whose address names no version, still disappears with no word when the draft is published from another device.

## Notes

- No page test holds `saveWaiting()` in `onAsk`: with that line removed, `BoardsPage.test.tsx` and `BoardComposer.test.tsx` stay green (run). The inventory does not name that behaviour, so this is a gap of the spec and not a finding. Should a test type a name, delete at once, and expect the save before the deletion?
- Opening the question and closing it now leaves `version=brouillon` in the address, and sends a waiting save at once instead of within 600 ms. I found no wrong result from either.
- The log of this branch holds a second discard refused at 01:14. Row 23 names only the one of 00:48. Does it belong to that row?

## Verdict: PASS
