# Technical validation — Friction inventory of PR #604

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, by design for a kaizen sweep
- Branch: claude/lessons-from-pr-604
- Base: 11bd0aeaecfb64d0a2cb94322a4ccd390469d3f4
- Run at: 2026-12-27T00:52:00Z
- Round: 1
- Reviewed: a9375d1a29ae4f725edef9354fec17c3c8b3d60b
- Touched workspaces: `@borso-app/mois-des-darons`, root `scripts/`, `.claude/`, `docs/`

The claims are the `fixed:`, `dantotsu:` and `knowledge:` decisions of the inventory, and its section *What a member can check*, cited as M1 to M7. The `no-op` rows (12 to 20) change nothing and have no row here. 1 use case routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01, dantotsu | Path triggers match the files git says are not committed, after each Bash call, passed or failed | scripts/hooks/checks/knowledge-triggers.core.ts:249, scripts/hooks/hook-events.ts:78 and :83 | `world.run('git', ['status', '--porcelain', '--untracked-files=all'])`; `PostToolUseFailure: [knowledgeTriggersOnFailure, knowledgeTriggersOnChangedFiles]`. Seen live in this review: after a `git checkout <base> -- <paths>`, the hook printed « A file changed here matches knowledge entries » | PASS |
| A02 | Row 02, M4 | The question stays live when an admin publishes the board, and pressing says why | apps/mois-des-darons/site/src/components/molecules/DeletionButton.tsx:60 | `<Button size="lg" disabled={deletion?.isPending} onClick={onConfirm}>` | PASS |
| A03 | Row 03, M1 | A board already deleted elsewhere closes on `Supprimer`, as after a deletion | apps/mois-des-darons/site/src/lib/queries/boards.queries.ts:148 | `await refuseUnlessDeleted(response, 'board-not-found');` | PASS |
| A04 | Row 04, M2 | A list read again without the opened board closes it and clears the address | apps/mois-des-darons/site/src/lib/queries/boards.queries.ts:47 | `signal.throwIfAborted(); closeMissing('boards', answer.boards.map(({ id }) => id));` | PASS |
| A05 | M3 | A component open over the board closes with it | apps/mois-des-darons/site/src/lib/navigation.store.ts:69 | `if (isAboveItsList) window.addEventListener(POP_STATE_EVENT, closeWhatIsBelow, { once: true });` | PASS |
| A06 | Row 04, « Rows 02 to 04 changed one application » and M1 to M7 list what changes | Closing what the list no longer holds loses nothing else a member was told | apps/mois-des-darons/site/src/lib/navigation.store.ts:70, routes/BoardsPage.tsx:28, routes/StandingsPage.tsx:49 | During the month, an admin opens a waiting board from the `Tableaux` view of the ranking, where `onOpenBoard` runs `openInPlace({ ...openScreen('boards'), boardId })`. Its author deletes it, or another admin refuses it. The admin presses `Accepter` and gets 409 `board-version-decided`. `useDecideVersion` reads the list again, `closeMissing` calls `history.back()`, and `BoardsPage`, which holds `decisionFailure` in its state, unmounts. The admin lands on the ranking with no word. The custom-boards spec, line 197, requires « `Cette proposition a changé entre-temps.` … over the list when the board is gone. Without it … they would believe their choice counted ». Probe, same test on both sides. Branch: `?ecran=classement&vue=tableaux`, `alert=undefined`. Base: `?ecran=tableaux&tableau=proposed`, alert shown | FAIL (blocking) |
| A07 | M5 | Any other refusal keeps the question open and says why | apps/mois-des-darons/site/src/lib/api.client.ts, `refuseUnlessDeleted` | `if (!isRefusedWith(error, goneCode)) throw error;` | PASS |
| A08 | M6 | The bin of a component asks, then removes it | apps/mois-des-darons/site/src/components/organisms/ComponentEditor.tsx | `question={t('boards.remove-question')}` … `onConfirm={onRemove}` | PASS |
| A09 | M7 | The deletion of a task keeps its behaviours | apps/mois-des-darons/site/src/lib/queries/tasks.queries.ts:108 | `await refuseUnlessDeleted(response, 'task-not-found');`, and `closeMissing('tasks', …)` keeps the view through `view: currentPlace.view` | PASS |
| A10 | Row 05 | `CLAUDE.md` names `screens.ts` | CLAUDE.md, *Checking a screen* | « Measure a screen on the sizes it must fit with `pnpm exec tsx scripts/browser/screens.ts <folder> --session <label>` », which matches the script's own usage line | PASS |
| A11 | Row 06 | The skill sends the browser run after the last review | .claude/skills/visual-validation/SKILL.md, step 3 | « Dispatch it once the last code review has passed and no edit is left »; the « meanwhile » sentence is gone | PASS |
| A12 | Row 07, dantotsu | A `text=` target is searched inside the last open modal | scripts/browser/first-visible.ts:10 | `const open = [...document.querySelectorAll(':modal')].at(-1) ?? document.body;` | PASS |
| A13 | Row 08 | The server prints the sign-in count and what resets it | apps/mois-des-darons/test/dev-database.setup.ts:33 | `${String(SIGN_IN_BUDGET.maxAttempts)} sign-ins every 15 minutes, then 429 … A restart resets the count.` True: `deleteAllDomainRows` empties `accountAttemptTable`, which `TABLES_THE_SEED_KEEPS` does not list | PASS |
| A14 | Rows 09, 10 | Both knowledge entries corrected | docs/knowledge/real-touch-gestures-over-cdp.md, docs/knowledge/agent-browser-cli-quirks.md | « Loading a page clears them: `50px` read back as `0px` »; « `wait` looks at the first match only ». The text was checked, the measures were not run again | PASS |
| A15 | Row 11 | The validator's scripts take the database address | .claude/agents/visual-validator.md:24 | « the evidence folder and the database address (`scripts/local-postgres.sh start <app> dev`) as arguments » | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts and .tsx files>` | exit 0, nothing printed; the app's `typecheck` also exits 0 | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nE '\bas [A-Za-z]'` on the changed source files | only `as const` | PASS |
| B03 | Blueprint shape: a file carrying `@FollowsBlueprint` copies the one it names | `scripts/blueprint.sh show molecule-presentational` | `// @FollowsBlueprint molecule-presentational` at DeletionButton.tsx:24, over `useState(false)` at :35. That blueprint « owns no state ». `molecule-local-state` is « for a molecule that needs a small interface flag of its own, such as … an open toggle », and every other molecule of this app with a `useState` carries it. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Documents agree with the mechanism | `docs/knowledge/README.md` and the header of `scripts/knowledge-triggers.py` | Both still say « `paths` are globs matched against the file a Write or an Edit targets ». They now also match every uncommitted file after a Bash call. Introduced: this branch; Fix size: two files, one sentence each | FAIL (non-blocking) |
| B05 | Standards checklist, every other `reviewer` bullet | Changed source files and `INVARIANTS.md` read in full | No finding. The new invariant is true, and its `Held by` test asserts it | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 11bd0aeaecfb64d0a2cb94322a4ccd390469d3f4 --coverage --reporter=verbose`: 33 files, 304 tests, coverage 100% | 0 | PASS |
| C02 | @borso-app/mois-des-darons | e2e not run: no api/ or domain/ file changed | - | PASS |
| C03 | root scripts | `pnpm exec vitest run scripts/hooks scripts/browser --reporter=verbose`: 50 files, 909 tests, `knowledge-triggers.core.test.ts` included | 0 | PASS |
| C04 | touched workspaces | Every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | M1, a board deleted elsewhere closes on `Supprimer` | `closes a board already deleted from another device, as after a deletion`, BoardsPage.test.tsx:787: `expect(window.location.search).toBe('?ecran=tableaux')`. Red on the code of the base (run) | PASS |
| D02 | M2, the list read again without the board | `leaves the address of a board the list no longer holds once it is read again`, BoardsPage.test.tsx:799: same assertion. Red on the base (run) | PASS |
| D03 | M3, the component and the board both close, and one Back leaves the list | `closes a board and the component open over it, back to the list`, navigation.store.test.tsx:126: `expect(window.location.search).toBe('?ecran=tableaux')` and `expect(window.history.state).toBeNull()` | PASS |
| D04 | M4, published while the question is open | `says that a board is published when that happens while the question is open`, BoardsPage.test.tsx:769: `toBe('Un tableau publié ne se supprime pas.')`. Red on the base (run) | PASS |
| D05 | M5, any other refusal keeps the question open | `keeps the question open and says why a deletion is refused`, TasksPage.test.tsx:299, and `keeps a board an admin published in the meantime`, BoardsPage.test.tsx:750: the alert text is asserted | PASS |
| D06 | M6, the bin of a component | `removes a component once it is confirmed`, BoardComposer.test.tsx:300: `expect(saved.at(-1)?.components).toEqual([])` | PASS |
| D07 | M7, the task keeps its behaviours | TasksPage.test.tsx:275, :299, :313, :329 and DeleteTaskButton.test.tsx, all unchanged and green | PASS |
| D08 | A late decision on a board that is gone, opened from the ranking (A06) | (none found). `says why the board an admin was deciding on is gone, until another one opens`, BoardsPage.test.tsx:675, opens the board with `replaceWith`, so `history.back()` never runs | FAIL (blocking) |
| D09 | Row 01, a file changed by a script prints its entry | `prints the entry of a file %s, which no command names`, knowledge-triggers.core.test.ts:393: `text: expect.stringContaining('invariants.md')`, for a file rewritten, created and renamed | PASS |
| D10 | Row 01, a command that only reads a path prints nothing | `reads no path out of a command, which may only read the file`, knowledge-triggers.core.test.ts:254: `toBeNull()` | PASS |
| D11 | Row 07, the tap finds the choice inside the sheet | Only a running page can show it. Probed here in Chromium with two nested dialogs: `behind` with none open, `front` with one, `inner` with two | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Any write path in the diff? | `git diff --name-only <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' 'apps/*/api/**' 'apps/*/domain/**'` prints nothing | PASS |
| E02 | `let currentPlace`, `const listeners` (navigation.store.ts:14 and :16) | Per-process state | Both existed before, and live in one browser tab whose address they mirror. No rule of the application rests on them | PASS |

## Blocking findings

- A06 — An admin whose decision comes too late on a board opened from the ranking is sent back there with no message. The base showed « Cette proposition a changé entre-temps. », as the custom-boards spec requires.
- D08 — No test opens that board above the ranking, so the suite stays green on A06.

## Non-blocking findings

- B03 — `DeletionButton` holds a state and names the stateless blueprint; `molecule-local-state` is the one that fits.
- B04 — `docs/knowledge/README.md` and `scripts/knowledge-triggers.py` still describe path triggers as Write and Edit only.

## Notes

- `closeInPlace` returns to whatever opened the board. After M1 or M2 on a board opened from the ranking, the member lands on the ranking and not on the list, as after a normal deletion. The invariant's « one Back leaves the list » holds there only in the sense that the list was never entered.
- The inventory does not name one visible change: a link to a board the reader may not see now loses its identifier from the address (`shows the list for the address of a board the reader may not see, and stops naming it`). It follows from M2.
- `15 minutes` is typed in the dev-server message while the count comes from `SIGN_IN_BUDGET`. Should the window come from `windowMs` too?

## Verdict: FAIL
