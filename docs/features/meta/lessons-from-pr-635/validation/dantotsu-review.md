# Dantotsu review, 2027-01-02

Entries: 2. PASS: 0. DIG: 0. REWORK: 2.

`docs/features/meta/lessons-from-pr-635/validation/dantotsu-review.md` is not written: my harness refuses report files, so please save this text there. I read the code at `3f459d388`, ran one probe, and ran neither the test suites nor the simulator.

## the-finish-time-a-second-organiser-erased: REWORK

- **Method:** The chain below the line ends on a missing solution, "No tool can list the edits that do not say what their author saw", which is detection. The root cause sentence says the same thing ("an edit nobody lists compiles, passes its tests and answers 200"), and it is the belief of PR #618's author, not of whoever wrote the line in May 2026. That belief is closer to *thought `where id = …` corrects the time the organiser saw, actually it replaces whatever is stored by then* (inferred from the code, the May transcript was not read).
- **Depth:** Next point of the chain: the rule arrived as prose alone (`9fb29454d` changes three Markdown files), then #618 built the shared comparison with `seen` optional, so an edit that says nothing stays legal (Machine). Evidence in `packages/shared/persistence/database/seen-change.core.ts`: `listConflictingFields(undefined, { notes: 'B' }, { notes: 'A' })` and the same call with `{}` both return `[]` (run).
- **Better solution:** In `seen-change.core.ts`, drop `| undefined` from `seen` in `refuseUnseenChange` and return a conflict for each written field absent from `seen`: the compiler then refuses most callers that omit it, and a partial `seen` is refused at run time. The lint rule lets this through today and the entry does not say so: it accepts `seen: seenValuesSchema.optional()` and Pragma's `barUpdateSchema`, a `.partial()` (both run). It also misses `changeTaskLimitForTool` in `apps/mois-des-darons/api/src/tasks/task-tool.service.ts`, changed by this branch, which reads the stored limit and sends it as `seen`, so an admin's assistant still overwrites a limit its author never saw; take `seen` from the tool's input, as Pragma's tools do.

Costs and limits of that solution:
- `apps/pragma/api/src/mcp/seen-change-tools.test.ts` pins that a tool call without `seen` succeeds, and the Last Loop spec of #618 accepts it for pages opened before the deploy. Both choices have to be reversed on purpose.
- Some Pragma repositories declare `seen?: SeenValues` themselves, so the change reaches their signatures and schemas. I did not count the edits or check the overlap with draft #633.
- It reaches only the callers of the shared function. Keep the lint rule for the routes that do not use it, and make it refuse an optional `seen`. Skull King's schemas are optional too, but its service refuses a missing value, so they need the schema made mandatory or a reason on the line.
- HTTP has the same split: [428 Precondition Required](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/428) answers a missing precondition and 412 a stale one (read in search results, page not opened). The Options table has no row for "the precondition is mandatory".

## the-home-page-called-cut-that-only-scrolled: REWORK

- **Method:** The line of defect, "The simulator gave it a picture … and measures nothing", is contradicted by the session's own records. Its friction line of 01:41 already holds the measure ("the page needs 372 px and Safari sideways on an iPhone 17 shows about 339"), and the spec row of that fix rejects the alternative "Keep the two rows and let the page scroll". The inventory says the transcript before 01:47 was not read, so the belief held at 01:41 is a guess written as a fact.
- **Depth:** This replaces the line of defect and the root cause: *thought no screen may ever scroll, actually a phone held sideways may*. `CLAUDE.md` says "on every screen of every app, phone and desktop … Never any scroll", while the table of `docs/standards/05-frontend-architecture.md` allows it at 667 x 375; the rule dates from 2026-12-24 (`001fb2786`), the exception from 2026-12-25 (`578d9b32c`), and the copy in `CLAUDE.md` never followed (Material, inferred until the transcript is read). The entry knows this and files it under detection ("The session had read the first").
- **Better solution:** Remove the second copy: the scroll bullet of `CLAUDE.md` states no rule of its own and sends to the table of standard 05, so the two cannot disagree. Keep the simulator's measure as detection, level 4 and not level 1, because "may scroll" does not stop a session that believes scrolling is forbidden. Fix it before trusting it with the keyboard up: `layout-scan.ts` and `SCROLL_SCAN` judge against `innerHeight`, a keyboard can [shrink the visual viewport alone](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport), and `BRING_IN_SIGHT_SCRIPT` in the same runner already uses `visualViewport`, so a button under the keyboard can read "fits" (inferred, not run on iOS).

`check-feature-success` now says "`run.log` says what each picture loses" and asks for shots with the keyboard up, so that false "fits" would be believed. Also, "No picture of the simulator comes without its verdict" is not exact: the launch and failed-step pictures still call `shoot` alone.

## Causal tree: the five roots

| Root | Deeper why? | What it is, and what removes it |
| --- | --- | --- |
| 1. Nothing lists the edits | Yes | "Nothing lists" is detection. The shared comparison treats a missing `seen` as consent (Machine). Make it mandatory, as above. |
| 2. The tool gives a picture | Yes, and it contradicts the root | The session had the numbers. `CLAUDE.md` holds a stale copy of the scroll rule (Material). Remove the copy. |
| 3. The pipeline counted reviews | Yes, half is left | The fix covers the technical review alone. See below. |
| 4. No test read a brief whole | Yes | "No test" is detection. The refused command exists because friction is written to the wrong file (Machine). See below. |
| 5. Hooks write a tracked file at any moment | No deeper why found | It lands on Method and holds: the log is tracked because the untracked one got lost (header of `scripts/kaizen.sh`). One sibling gate remains. See below. |

**Root 3.** A visual report carries no `Reviewed:` line, so git cannot be asked what changed since. `the-review-that-stopped-before-the-last-change.md` listed this under *Similar instances* and left it. In `validate()` of `.claude/workflows/feature-pipeline.js`, `isFixedSince` requires `kind === 'technical'`. A visual review that failed twice and was then fixed by hand therefore skips its loop and returns `needs-main-session`, so a session would again have to edit `state.json` (read in the code, not replayed). Add the `Reviewed:` line to `.claude/agents/visual-validator.md` and drop the `kind` condition.

**Root 4.**
- The record step asks for `git status` in another worktree only to fetch the friction a validator logged there.
- `log_owner` in `scripts/kaizen.sh` sends an agent's lines to the main checkout when its branch matches `worktree-agent-*`. Workflow agents run on `worktree-wf_*`, which it does not match, so their lines go to a throwaway log. `ls docs/kaizen | grep -c worktree-wf` prints 87.
- PR #620 added the copy step to recover them, and its test pinned the refused command as text.
- Matching `worktree-wf_*` in `log_owner` would let the copy step be deleted instead of reworded. Settle one thing first: who commits those lines in the shared checkout, because the pipeline's start and the create call both want it clean.
- The refusal itself is a recurrence of `the-validator-briefs-the-worktree-guard-refused.md`, whose eradication was level 5. By the skill's own rule that is a failure of that eradication, and it deserves an entry rather than a `refactor` row.
- The contradictory "commit" and "commit nothing" is a separate cause, and passing what to commit as an argument removes it.

**Root 5.** `scripts/hooks/checks/gh-pr-create.core.ts` still refuses to open a pull request over any uncommitted change, including lines the hooks wrote. That is the gate of `the-run-record-that-kept-its-own-pull-request-closed.md`, so apply the same exclusion there or say why not. The new check before a kaizen reads `docs/kaizen` alone, so uncommitted lines of `docs/quality/hook-firings` are lost after a merge. *Properties dropped* does not mention it.

## What to change first

1. Read the transcript around 01:41, then rewrite the second entry around the two copies of the scroll rule.
2. Make `seen` mandatory in the shared comparison, and fix `changeTaskLimitForTool`.
3. Rewrite roots 1, 2 and 4 of the tree, which name a missing check or a cause the evidence contradicts.
