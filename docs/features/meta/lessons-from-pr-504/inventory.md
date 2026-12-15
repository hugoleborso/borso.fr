# Friction inventory of PR #504

PR #504 was the kaizen sweep of PR #493. This sweep ran in a new session the
shipping session started, at 409,605 tokens of context, above the 250,000
threshold (measured with `get_session`). Sources are the 18 lines PR #504 added
to `docs/kaizen/claude/lessons-from-pr-493.md`, the operator's two typed
messages and the shipping session's own list of refusals (sent by that
session after it ran `scripts/kaizen/operator-messages.ts`), the PR's
conversation, its CI runs and its one technical validation report. No other
`kaizen` pull request was open.

The shipping session reported that no CI run went red. The `mutation` job of
run 49554142253 failed on commit `6d07e2a6f` (measured with `gh api`), so row
21 rests on CI, not on that report.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | implementation | The worktree guard refused a whole chained call, the `echo` that wrote a probe input included, and the next call failed on the missing file | log `impl-meta` 13:13 | The harness drops the whole Bash call on a refusal | none, the refusal already prints "Nothing in this call ran" | no-op: covered by `docs/knowledge/the-worktree-guard-reads-shell-text.md` and the refusal's own line |
| 02 | implementation | `git grep -n 'svg' apps/*/site/public` printed nothing while two SVG favicons exist | log `impl-art` 13:13 | The pathspec is relative to the cwd. From `apps/borso-fr` the same command prints 0 matches, from the root it prints the favicon (measured) | none | no-op: git behaviour, reproduced; `no-hand-drawn-art` does not use `git grep` |
| 03 | post-merge | 100-event `list_events` pages cover 3 to 7 minutes and spill at 120k to 290k characters | log `transcript` 13:08 | Paging another session's transcript from outside | `/after-task-kaizen` sent the transcript to a subagent | merge into 04 |
| 04 | post-merge | 16 pages reached back two hours of a four-day session | log `transcript` 13:09; shipping session's note | Same | Same | no-op: eradicated by `49b088246`, the script now reads its own session; it answered this sweep in one message (measured) |
| 05 | validation | The Design canvas publishes no `support.js` | log `knowledge` 13:15 | The viewer serves it, the artifact does not | none | no-op: `.claude/skills/visual-validation/SKILL.md:66` says so |
| 06 | validation | `addinitscript` is absent from `agent-browser --help` on 0.45.0 | log `knowledge` 13:15 | The knowledge entry described 0.35.2 | none | no-op: PR #504 corrected `docs/knowledge/agent-browser-cli-quirks.md:211` |
| 07 | validation | The agent-browser entry's summary passed 400 characters and the entry is about 460 lines | log `knowledge` 13:15 | Traps accumulate in one entry | none | no-op: the summary fits now (`check-knowledge-triggers.sh` passes); splitting would print several summaries for one `agent-browser` command, since every part shares the trigger |
| 08 | implementation | The operator-messages script was written against an inferred transcript shape | log `impl-messages` 13:20 | The sweep session had no typed line to observe | none | no-op: the script ran in the shipping session for this sweep and returned both typed messages with their times (measured) |
| 09 | implementation | Proving the dev registration sweep took a real signed-out click and a 10-minute wait | log `impl-app` 13:14 | No test route moves a claim deadline | none | no-op: one proof of a dev-only change; a route that moves deadlines adds app surface for it, and no other sweep logged it (grep) |
| 10 | implementation | `pnpm exec vitest run --project back-e2e` stops at `DATABASE_URL must be set` | log `impl-app` 13:14 | Only `pnpm run test:e2e` exports `DATABASE_URL` | `docs/knowledge/pnpm-run-test-double-dash-drops-the-filter.md` and the `no-test-double-dash` refusal both recommended the bare call | fixed: both now name the back-e2e exception |
| 11 | pr-description | The open-pr hook refused `-F body=@$B` | log `hook:open-pr` 13:26; shipping session's note | The hook read every variable as unknowable, even one the same command assigned a literal | Ten earlier branch logs carry the line; PR #465 row 38 recorded it as a no-op | dantotsu: a-refusal-eleven-sweeps-walked-around |
| 12 | pr-description | The api-validation hook refused the PR until a technical validation report existed | log `hook:api-validation` 13:26; shipping session's note | The sweep changed `apps/last-loop-lepin/api/`, and `/after-task-kaizen` never says a sweep validates | Three sweep logs carry it | fixed: `/after-task-kaizen` step 4 names `/technical-validation` for a sweep that changes `apps/*/api/` |
| 13 | validation | `/artifact-emulator` is named as a skill but is no folder under `.claude/skills/` | log `technical-validator` 13:32 | It is the synced `anthropic-skills:artifact-emulator` | none | fixed: `.claude/skills/visual-validation/SKILL.md` names it by its full name |
| 14 | pr-description | The session hook refused a body without the session link | log `hook:one-pull-request-per-session` 13:34; shipping session's note | The attribution was appended inside the call row 11 refused | `/after-task-kaizen` never said to end the body with the attribution | fixed: step 4 says so, and row 11 removes the refusal that dropped it |
| 15 | implementation | The implementer's proof refusal landed in the friction log | log `hook:validation-runs-as-its-agent` 13:42 | Refusals were logged unless the writer remembered `KAIZEN_LOG_REFUSALS=0` | PR #224 row 33 and PR #435 row 48 saw the same | dantotsu: proof-runs-kept-landing-in-the-friction-log |
| 16 | implementation | Two mutants survived the validation dispatch check at `6d07e2a6f` | log `impl-recheck` 13:51 | Pushed after the validated SHA without a mutation run | row 21 | merge into 21 |
| 17 | implementation | A 23-line check cost 25 counted lines and the brief quoted 121 where the head measured 123 | log `impl-recheck` 13:51 | The brief measured an earlier tree | none | no-op: the gate measures the head, which is the number that counts |
| 18 | implementation | `agent-runs-in-worktree` refusal lines mixed into another check's proof output | log `impl-recheck` 13:51 | The proof brief had no isolation, so both checks refused it as the harness would | row 15 | merge into proof-runs-kept-landing-in-the-friction-log |
| 19 | validation | The operator answered "rows that failed and what could have been affected by the change. Never ask me" | operator message 13:42 | The skill rule makes "what a session waits for" his call, and the session asked which rows a rerun covers | `/after-task-kaizen` *A mechanism that changes how the operator works* | fixed: the rule now says rerun scope is not his call |
| 20 | post-merge | The operator wrote "merge it" | operator message 18:34 | Direction | none | no-op: direction with no lesson |
| 21 | ci | The `mutation` job failed at `6d07e2a6f` with two survivors | ci: run 49554142253 | A fix pushed after the technical validation, with no second round | none | no-op: mutation runs in CI by the operator's PR #216 decision, and the next head was green |
| 22 | post-merge | The shipping session reported that no CI run went red | its message to this sweep | It answered from memory | CLAUDE.md *Verify before asserting* | no-op: this sweep checked CI with `gh api`; one occurrence |
| 23 | pr-description | `kaizen.sh balance` refused the first push, 52 added against 24 removed | shipping session's note | The sweep added code before deleting any | none | no-op: the gate did what it is for, and code was deleted to pass it |
| 24 | implementation | `doc-links` refused a commit whose dantotsu linked a file not yet written | shipping session's note | The link was committed before its target | none | no-op: both landed in the next commit |
| 25 | pr-description | The open-pr hook refused `-F body=@$B` | shipping session's note | Row 11 | Row 11 | merge into a-refusal-eleven-sweeps-walked-around |
| 26 | pr-description | The api-validation hook refused opening the PR | shipping session's note | Row 12 | Row 12 | merge into 12 |
| 27 | pr-description | The session hook refused the body without its link | shipping session's note | Row 14 | Row 14 | merge into 14 |
| 28 | implementation | `check-dantotsu-front-matter` refused branch commits a squash merge renamed | shipping session's note | PR #493 was squash-merged | none | no-op: `.claude/skills/dantotsu/SKILL.md:154` says to write `[self]` for that reason |
| 29 | implementation | The widened validation check refused the session's own brief to edit the visual-validation skill | shipping session's note | The match read skill paths as dispatches | none | no-op: fixed in `6d07e2a6f` in the same PR |
| 30 | post-merge | The transcript subagent paged 16 pages for two hours of four days | shipping session's note | Row 04 | Row 04 | merge into 04 |
| 31 | implementation | Worktree agents logged to `docs/kaizen/worktree-agent-<id>.md`, copied by hand | shipping session's note | Agents dispatched before the `kaizen.sh` fix | none | no-op: eradicated by PR #504's `worktree-agents-logged-friction-to-files-nobody-swept` |
| 32 | post-merge | The container restarted twice while waiting on CI | shipping session's note | Container lifecycle | none | no-op: no state was lost |
| 33 | post-merge | This sweep sent a `git commit` to `/dev/null` and the swallowed-push hook refused it | this branch's log 18:46 | Pre-commit printed about fifteen lines for every passing check, so agents quieted the commit and its refusals with it | Eight branch logs carry the same refusal | fixed: `.husky/pre-commit` prints only the checks that refuse; a planted bad dantotsu still prints its reasons (measured) |
