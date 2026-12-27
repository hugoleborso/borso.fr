# Technical validation — Friction inventory of PR #606

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 3ab955a835e5fdebc70883d6492a1dd71b6b609f
- Run at: 2026-12-27T01:28:34Z
- Round: 1
- Reviewed: c21544896464afeabe0866aa670ae40bf7c601e2
- Touched workspaces: `@borso-app/mois-des-darons` (site only), `docs/`, `.claude/agents/`

Category A takes its claims from the `fixed:`, `dantotsu:` and `knowledge:` decisions and from *What a member can check*. The `no-op:` rows 07, 08 and 11 to 15 imply no change and are skipped. Rows 03, 04 and 05 shipped in #606 and are outside this diff, so only their commits were checked. 0 use cases routed to /visual-validation; out of scope for this report.

The probes named below were temporary tests or source edits, removed after each run.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 02, check 1 | A board created from a closed sheet joins the list and does not open by itself | `apps/mois-des-darons/site/src/components/organisms/CreateBoardForm.tsx:29`, `lib/queries/boards.queries.ts:58` | `createBoard.mutate(board, { onSuccess: ({ id }) => { onCreated(id); } })`; the hook only runs `queryClient.setQueryData<BoardsAnswer>(boardsKeys.all, (known) => writeBoard(known, board))` | PASS |
| A02 | Row 02, check 2 | A late goal answer leaves the reopened sheet and its text | `components/organisms/GoalForm.tsx:32`, `lib/queries/account.queries.ts:88` | `changeGoal.mutate(picked, { onSuccess: onSaved })`; the hook runs `writeMember(member)` and `void queryClient.invalidateQueries(…)` | PASS |
| A03 | Rows 02 and 06 | The late answer for one assistant leaves the question about another open | `components/organisms/AssistantConnections.tsx:25-28` | `const leaving = grants.find(({ id }) => id === leavingId);` A probe with two assistants passes here and fails on the base code | PASS |
| A04 | Row 06, check 3 | "The question closes once the assistant has left the list" | `lib/queries/assistant-grants.queries.ts:46`, `components/organisms/AssistantConnections.tsx:28` | **Failing case:** Claude is connected and its question is open. A `GET /api/assistant-grants` is in flight, as after coming back to the window. The member taps `Déconnecter`, the `DELETE` answers and the question closes. The earlier `GET` then answers with Claude still in it. The question « Déconnecter Claude ? » **reopens by itself**, because `leavingId` still holds the id and `onSuccess` cancels no read in flight. Reproduced by a probe test: `expected <dialog …> to be null`. On the base code the row comes back too, but the question stays closed, so the reopening is new. With `await queryClient.cancelQueries({ queryKey: assistantGrantsKeys.all })` at the start of `onSuccess`, as `boards.queries.ts:59` does, the probe passes | FAIL (blocking) |
| A05 | Check 3 | The question stays open with its message when the disconnection fails | `components/organisms/AssistantConnections.tsx:69-77` | `<FailureNote failure={disconnect.error} />` inside the sheet, shown while the list holds the assistant | PASS |
| A06 | Row 01 | dantotsu `the-proposal-that-left-after-its-author-gave-it-up`; six other applications have the default | `lib/query-client.setup.ts:8` | `mutations: { retry: 0, networkMode: 'always' }`. `grep -L networkMode apps/*/site/src/lib/query-client.setup.ts` prints Archipel, Banana Rush, Borsouvertures, Last Loop, Skull King and Talos | PASS |
| A07 | Row 02 | dantotsu `the-late-answer-that-closed-someone-elses-sheet`, its proof and similar instances | `docs/dantotsus/the-late-answer-that-closed-someone-elses-sheet.md` | With the six site files put back to the base, the two tests it names fail. The installed `@tanstack/react-query` is 5.108.7 and its `mutationObserver.ts:258` reads `if (mutateOptions && this.hasListeners())`. Its grep finds four more mutations: `useSignUp`, `useSignOut`, `useDecideVersion`, `useCastVote` | PASS |
| A08 | Rows 03 to 06 | The commits cited exist | git | `613c02cac`, `8fc961d2d`, `0ad6a7cc1` and `73419572b` all resolve, with matching subjects | PASS |
| A09 | Row 09 | The knowledge entry names the limit of Mois des darons | `docs/knowledge/driving-previews-with-agent-browser-and-argent.md:151` | "ten sign-ins in fifteen minutes trip it, successful ones included", matching `SIGN_IN_MAX_ATTEMPTS = 10` and `SIGN_IN_WINDOW_MINUTES = 15`. "Seed again, which clears the count" holds: `test-seed.repository.ts:17` deletes every table but three, and `account_attempt` is not one of the three | PASS |
| A10 | Row 10 | The agent definition names the worktree path | `.claude/agents/visual-validator.md:24` | "take the URL, the session name and the evidence folder as arguments and hold no worktree path" | PASS |
| A11 | Row 16 | `cost.md` added, ADR-2026-12-26T2331 accepted | `docs/features/meta/lessons-from-pr-606/cost.md`, the ADR | `- **Status:** accepted` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 10 changed source and test files>` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | Only `as const`, one of them followed by `satisfies`, and words in test titles | PASS |
| B03 | Standards checklist | The six changed source files read in full against every `reviewer` bullet, with the blueprints `query-pessimistic-mutation`, `organism-mutation-panel` and `organism-form` | No finding beyond A04. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |
| B04 | Dantotsu front matter | `pnpm exec tsx scripts/quality/check-dantotsu-front-matter.ts` | exit 0, "499 dantotsus carry a complete, resolvable front matter" | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 3ab955a835e5fdebc70883d6492a1dd71b6b609f --coverage --reporter=verbose` | 0; 19 files, 179 tests, `BoardsPage`, `MePage`, `TasksPage`, `GoalForm` and `boards.queries` among them | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | A sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Check 1: the list stays and the board joins it | `it('stays on the list when the creation of a closed sheet answers late')` at `site/src/routes/BoardsPage.test.tsx:345`; `expect(await screen.findByRole('button', { name: /Lève-tôt/u })).toBeTruthy()` at :357 | PASS |
| D02 | Check 1: the board does not open by itself | Same test; `expect(window.location.search).not.toContain('created')` at :358. Fails on the base code | PASS |
| D03 | Check 2: the goal sheet stays open with what was typed | `it('keeps the goal being typed when the answer of a closed sheet arrives')` at `site/src/routes/MePage.test.tsx:128`; `.toBe('5001')` at :151. Fails on the base code | PASS |
| D04 | Check 3: the question closes once the assistant has left the list | (none asserts it) `it('disconnects one after a confirmation')` at `MePage.test.tsx:218` asserts only `Aucun assistant connecté`, never that the dialog is gone. **Failing case:** with `leaving` read from a copy of the list that outlives the disconnection, the question stays on screen for good, and all 27 tests of `MePage.test.tsx` and `screens-fit.test.tsx` still pass | FAIL (blocking) |
| D05 | Rows 02 and 06: the late answer for one assistant leaves the question about another open | (none) **Failing case:** with `AssistantConnections.tsx` and `assistant-grants.queries.ts` put back to the base, disconnecting Claude, closing, and opening the question of a second assistant loses that question when Claude's answer arrives. No existing test fails on that code; only this review's probe does | FAIL (blocking) |
| D06 | Check 3: the question stays open with its message on a failure | `it('keeps the confirmation open when the assistant stays connected')` at `MePage.test.tsx:226`; `expect(await screen.findByRole('alert')).toBeTruthy()` | PASS |
| D07 | Row 02: the rewritten proposal test still holds its rule | `it('keeps the sheet being typed in when the answer of a closed one arrives')` in `site/src/routes/TasksPage.test.tsx`; `.toBe('Vider le grenier')`. It fails when `onProposed` is given to the hook | PASS |
| D08 | Row 01: a write made offline fails at once | `it('fails a write at once while the phone is offline, and never sends it later')` in `site/src/lib/query-client.setup.test.ts`; `expect(write.state.isPaused).toBe(false)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does the diff write to a database or keep state per process? | `git diff --name-only <base>...HEAD -- *.service.ts *.repository.ts *.controller.ts apps/mois-des-darons/api apps/mois-des-darons/domain` prints nothing, and the grep for module-level `let`, `Map` and `Set` finds nothing in the six changed site files. The race in the browser's cache is A04 | PASS |

## Blocking findings

- A04 — A list read already in flight when an assistant is disconnected reopens its question by itself. New on this branch, one line to fix in `assistant-grants.queries.ts`.
- D04 — No test asserts that the question closes once the assistant has left the list.
- D05 — No test holds the late answer of one assistant away from the question of another.

## Non-blocking findings

- none

## Notes

- The coverage table of C01 is empty (0/0), so coverage of the changed lines was judged by reading and by the probes, not by that table.
- The figures of `cost.md` and the counts of sources in the inventory come from `get_session` and the session's own turns, which this review cannot read. They were not checked.

## Verdict: FAIL
