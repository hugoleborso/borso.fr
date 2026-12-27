# Technical validation — Friction inventory of PR #604

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, by design for a kaizen sweep
- Branch: claude/lessons-from-pr-604
- Base: 33a516907f5f07cd6dba96c4ce978f7e72210f97
- Run at: 2026-12-27T01:30:56Z
- Round: 1
- Reviewed: bf210ecb709a5f40bce337d484dd4ce4990fc443
- Touched workspaces: `@borso-app/mois-des-darons`, `docs/`

This is round 1 on the revision made since [the last report, which passed](./technical-validation-2026-12-27-0118.md). It covers `9dd266685`, the only commit since that changes code, and the conflict resolution of the merge `bf210ecb7`. The other rows stand in the reports [0045](./technical-validation-2026-12-27-0045.md), [0052](./technical-validation-2026-12-27-0052.md) and [0118](./technical-validation-2026-12-27-0118.md).

The merge brought other work of `main` above the base. It was not reviewed, but the `--changed` test runs include it. The files under review come from `git log --first-parent --no-merges`.

« What a member can check » is cited as M1 to M8. 0 use cases routed to /visual-validation; out of scope for this report. No browser was opened for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 21, M7 | The question on a component « stays open when the draft is published meanwhile » | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:49 | `const shownVersion = getVersionAddressName(opened.version);` then `openInPlace({ ...place, boardVersion: shownVersion, componentId: openedId });`. The version written is the one on screen, for the composer and the read-only view alike | PASS |
| A02 | M7 | Pressing `Supprimer` takes the component off the board | apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx:180 | `change({ type: 'remove', id: edited.id }); onEdited();`. Probe run with no publication: `PUT /api/boards/own` with `"components":[]`, and the composer shows free cells only | PASS |
| A03 | M7, both sentences together | After that press on a draft published meanwhile, the author sees the component gone | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:48 | Failing case, run: open `own` from the list, open its component, tap the bin, the list read again holds the board as published, press `Supprimer`. The address becomes `?ecran=tableaux&tableau=own`, the screen shows the published version, and « Agrandir Points du groupe », the component just deleted, is still there. With `version=brouillon` named before the component opened, the composer stays and shows it gone. The new entry names the version, and the entry below it, where the close goes back, still names none. Non-blocking: the save is sent with the component off, « Ma version » is one tap away, and M7 does not say which version follows. Introduced: this branch, since the question vanished before and the press could not happen. Fix size: one file, for example writing the version in the current entry before the component opens | FAIL (non-blocking) |
| A04 | Dantotsu of row 21 | « Opening the question on a board, or one of its components, writes the version it shows in the address » | apps/mois-des-darons/site/src/routes/BoardsPage.tsx:50 | True for the entry of the component, which is written when the component opens and so before its question can be asked | PASS |
| A05 | Row 23 | Two discards were refused, at 00:48 and 01:14 | docs/kaizen/claude/lessons-from-pr-604.md | Two lines « `hook:no-discarding-reset` discarded uncommitted work without saving it first », `[2026-12-27 00:48]` and `[2026-12-27 01:14]` | PASS |
| A06 | The merge `bf210ecb7` | The resolution keeps both sides | apps/mois-des-darons/site/src/lib/queries/boards.queries.ts:146 | It keeps `refuseUnlessAccepted(response, 'board-not-found')` and drops `networkMode: 'always'`, which `main` moved to `mutations: { retry: 0, networkMode: 'always' }` (query-client.setup.ts:8). `INVARIANTS.md` keeps the rule of each side | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `BoardsPage.tsx`, `BoardsPage.test.tsx`, `BoardComposer.test.tsx`, `boards.queries.ts` | exit 0, nothing printed; the app's `typecheck` also exits 0 | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nE '\bas [A-Za-z]'` on the same files | only `as const`; the other match is a word in a test title | PASS |
| B03 | Standards checklist | `BoardsPage.tsx` and `boards.queries.ts` read in full, with the blueprint `route-list-page` | No finding. The route composes organisms, and the name of the version comes from `getVersionAddressName` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 33a516907f5f07cd6dba96c4ce978f7e72210f97 --coverage --reporter=verbose`: 40 files, 410 tests, coverage 100%, `BoardsPage.test.tsx` (43) and `BoardComposer.test.tsx` (14) included | 0 | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed 33a516907f5f07cd6dba96c4ce978f7e72210f97 --reporter=verbose`, run because the merge brought `api/` and `domain/` files: 23 files, 220 tests | 0 | PASS |
| C03 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons exec vitest run --project core`, run because the merge added two packages to the lockfile importer of this app alone: 230 files, 1898 tests | 0 | PASS |
| C04 | @borso-app/mois-des-darons | Every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing | PASS |
| C05 | docs/knowledge | `python3 scripts/knowledge-triggers.py check`: 198 entries, each with a trigger | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | M7, the question on a component stays open when the draft is published meanwhile, the address naming no version | `keeps the question on a component open when the draft is published meanwhile`, apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:800: `expect(screen.getByRole('heading', { name: 'Supprimer ce composant ?' })).toBeTruthy()`. With the version no longer written, it fails: no such heading (run) | PASS |
| D02 | The version on screen is written when a component opens, in the read-only view too | `enlarges a component with its values, at the position its slider holds`, BoardsPage.test.tsx:506: `'?ecran=tableaux&tableau=moving&version=publie&composant=figure'`. It fails on the same probe (run) | PASS |
| D03 | A name still being typed is saved before the board's question opens, the gap noted in report 0118 | `saves a name still being typed before it asks to delete the board`, apps/mois-des-darons/site/src/components/organisms/BoardComposer.test.tsx:313: `expect(saved.map(({ name }) => name)).toEqual(['Il dort'])` within 300 ms, under the 600 ms of the delayed save. With `saveWaiting()` removed from `onAsk`, it fails on `[]` (run) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and kept state | Any in the revision? | `git log --first-parent --no-merges --name-only --format= 33a516907f5f07cd6dba96c4ce978f7e72210f97..HEAD` lists no file under `api/`, `domain/` or `infra/`. The code changed is `BoardsPage.tsx`, which adds no module-level variable | PASS |

## Blocking findings

None.

## Non-blocking findings

- A03 — After `Supprimer` on a component of a draft published meanwhile, the author lands on the published version, where the deleted component still shows. The draft itself is saved without it.

## Notes

- Closing the component with Back, with no deletion, takes the same path to the published version. Read from the code, not run. One fix covers both.
- Row 23 is a no-op because « the refusal gives the command that saves first, and it passed ». `/after-task-kaizen` says that « the hook worked » and « the session got it another way » are never no-ops, and PR #596 row 21, which the row names, already points to PR #589 row 07. Is the cause, a hook that judges a discard alone, meant to stay?

## Verdict: PASS
