# Technical validation — A feature cannot ship on a failed check, or end half finished

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/nice-clarke-8f7x9u
- Base: 438ad0b34c4ec8af6036e109e8da55084ad8f550
- Run at: 2026-12-27T19:48:41Z
- Round: 2
- Reviewed: 0b3680291fc9fd2ef96102b78e8edcba250378c8
- Touched workspaces: repository root (`scripts/`, `.claude/`, `docs/`)

The previous report, [`technical-validation-2026-12-27-1938.md`](technical-validation-2026-12-27-1938.md), was a round 1 that failed. This round reads one commit, `0b3680291`, over `2b7bd64d3..HEAD`. The commit dismisses A03 and A06. It also carries new claims, which have rows in A and D: behaviour 1 reworded, the sentence on a failed call in behaviour 2, the « Success figure » heading, and the script `scripts/warn-red-main.sh`. Every other row stands in the previous report. 0 use cases routed to /visual-validation; out of scope for this report.

The probes were temporary edits, put back after each run, and one temporary test file, now deleted.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, D05: a technical PASS on one app answers the FAIL of another. **Dismissed**: a gate per app would hold skull-king on `technical-validation-2026-12-27-0445.md`, whose findings the next round took up while naming last-loop-lepin alone | The claim holds. `…-0445.md` names `last-loop-lepin` and `skull-king` and says FAIL. `…-0520.md` is its round 2, names `last-loop-lepin` alone and gives each blocking finding a row (R01 to R05). No later technical report of that folder names `skull-king`. The spec (behaviour 1) and docs/standards/12-linting-and-gates.md:481-485 now state the rule by kind. `.claude/agents/technical-validator.md:31` closes the one gap in the chain, a round 1 that follows a failed round 2: `and its blocking ones when it says FAIL` | PASS |
| R02 | A05, D07: a step whose call was refused counts as done | `0b3680291` scripts/hooks/checks/feature-is-finished.core.ts:32, `later: calls.slice(index + 1).filter(({ hasFailed }) => !hasFailed)`, from `block['is_error'] === true` at scripts/hooks/transcript.core.ts:44. A hook refusal in a real transcript of this container has that shape: `"is_error":true,"tool_use_id":"toolu_…"`. Test `counts no step whose call failed, and still counts a merge whose command did`, feature-is-finished.core.test.ts:105, red when the filter is taken out | PASS |
| R03 | A06: `gh pr merge` with no number is not seen. **Dismissed**: the merge a session makes names its pull request, as step 3 of `/check-feature-success` prescribes | The claim holds. `.claude/skills/check-feature-success/SKILL.md:16` gives `gh api repos/hugoleborso/borso.fr/pulls/<n>/merge -X PUT`. A search of `.claude`, `CLAUDE.md`, `docs/standards`, `docs/knowledge` and the shell scripts of `scripts/` and `scripts/pr/` finds no `gh pr merge` | PASS |

The other non-blocking findings of round 1 were fixed too. B01 now reads `because each caller skips every block that is not a dict`, B02 is the rewritten paragraph of standard 12, and D14 is row D04 below.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | Refused when the API or the site of an app changes | scripts/pr/feature-records.core.ts:39 | `(API_FILE.test(path) \|\| isFrontEndCode(path)) && isCodeChange(path)` | PASS |
| A02 | Behaviour 1 | A visual report counts for the apps it names, a technical one for the branch | scripts/pr/feature-records.core.ts:24, 83 | `GRADED_APPS = /^- App: .*/mu` and `graded === null \|\|`. No technical report under `docs/features` has an `- App:` line. Probe with pragma and talos both changed: a technical FAIL naming pragma then a PASS naming talos gives `[]`, and a later FAIL naming talos holds both apps | PASS |
| A03 | Behaviour 2 | A step whose call failed is missing | scripts/hooks/checks/feature-is-finished.core.ts:32 | `.filter(({ hasFailed }) => !hasFailed)` | PASS |
| A04 | Behaviour 2 | A query under *Success* is found under both headings the specs use | scripts/hooks/checks/feature-is-finished.core.ts:8 | `/^#+ Success(?: figure)?$…/imu`. The specs under `docs/features` hold `## Success` and `## Success figure`, and no other form | PASS |
| A05 | Behaviour 4 | A starting session is told of a red last finished run | scripts/install-repo-deps.sh:175, scripts/warn-red-main.sh:6 | `"$REPO_ROOT/scripts/warn-red-main.sh" \|\| true`, then `for workflow in full-suite deploy; do`. The query and the message are the ones of the block it replaces, with the prefix `log` printed, and the file is executable | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | The changed code of the fix read against the bullets that reach tooling: naming, comments, disable reasons | no finding. The Stryker reason at scripts/hooks/transcript.core.ts:20 is true of both callers, `isRecord` at :42 and the loop at scripts/hooks/checks/screens-shown.core.ts:78 | PASS |
| B02 | Type assertions and `any` | read in the diff of the fix | none added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `scripts/pre-push-passed.sh 2b7bd64d320c943bd2895d4646f322e6c8cc90bb` printed `knip oxlint commitlint tooling` | 0 | PASS |
| C02 | root tooling | `pnpm exec vitest run --changed 2b7bd64d320c943bd2895d4646f322e6c8cc90bb --reporter=verbose`, 4 files and 84 tests | 0 | PASS |
| C03 | root tooling | `pnpm exec vitest run` on `scripts/warn-red-main.test.ts`, `transcript`, `feature-is-finished`, `screens-shown` and `feature-records`, 5 files and 161 tests | 0 | PASS |
| C04 | root tooling | `pnpm run typecheck:tooling` | 0 | PASS |
| C05 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: a technical report counts for the branch, whatever app it names | (none found). **Case:** change `GRADED_APPS` to `/^- (?:App\|Touched workspaces): .*/mu`, which is the gate per app the commit rejects. The 77 tests of `feature-records.core.test.ts` stay green. Non-blocking because the behaviour was probed and is right (A02) | FAIL (non-blocking) |
| D02 | 2: a step whose call failed is missing | `counts no step whose call failed, and still counts a merge whose command did`, feature-is-finished.core.test.ts:105, `toEqual(block(NO_KAIZEN, NO_TITLE))`; and `marks the call whose result is an error`, transcript.core.test.ts:36, `toEqual([false, true])` | PASS |
| D03 | 2: the query under « Success figure » | `reads the query under a heading that says Success figure too`, feature-is-finished.core.test.ts:112, `toEqual(block(NO_CHECK))`, red without the change | PASS |
| D04 | 4: a red `full-suite` or `deploy` is told | `names a red deploy, the commit that broke it and the open pull requests`, warn-red-main.test.ts:58, the whole line in `toEqual`, red when `deploy` leaves the loop; `reads the last finished run while a newer one is still going`, :64, `toContain('full-suite failed at https://run/1')`, red when `full-suite` leaves the loop or when an unfinished run is read | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The fix names no `*.service.ts`, `*.repository.ts` or `*.controller.ts` file and adds no module-level mutable state | `git diff 2b7bd64d3..HEAD` holds only `scripts/`, `.claude/` and `docs/` | PASS |

## Blocking findings

None.

## Non-blocking findings

- D01 — no test holds the rule that a technical report counts for the whole branch, so the per-app gate the commit rejects could come back with every test green.

## Notes

- A hook refusal was seen in a transcript with `is_error: true`. An error returned by `create_session` or `set_session_title` itself was not, because this container's transcripts hold none. Do those two tools mark their own failures with `is_error`, or only answer with an error text?
- The 120 s target for `history-and-types` can only be read from CI runs after the merge. It was not measured here.

## Verdict: PASS
