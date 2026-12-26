# Technical validation — Friction inventory of PR #595, the fixes since c463eca4d

- Spec: [`../inventory.md`](../inventory.md), rows 50 and 51, with the dantotsu the diff edits
- Plan: none, a kaizen sweep has none
- Branch: claude/lessons-from-pr-595
- Base: c463eca4d5d875dff16d824a9ac2e385bd7201fc
- Run at: 2026-12-26T20:43:04Z
- Round: 1
- Reviewed: adf025a6a457d0f47e98606698e439eb7de46b91
- Touched workspaces: the root, for `scripts/`

This is round 1 on the revision made since [`technical-validation-2026-12-26-2037.md`](./technical-validation-2026-12-26-2037.md), itself a round 2. It reads two commits, `89f958fd7` and `adf025a6a`. The other rows stand in the earlier reports and are left out. The findings of the previous report are the claims this revision answers, so A and D re-check each one. 0 use cases routed to /visual-validation.

The probes of A ran both checks, `screenshot-page-health` and `screen-fits`, against real `agent-browser` sessions.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 51, previous A02 | "the check says it looked at nothing and names `--session`" | scripts/hooks/checks/screenshot-page-health.core.ts:67-71 | `if (command.includes(SESSION_VARIABLE) && listScreenshotFlags(command).length > 0)` returns "Nobody looked at the page of that screenshot. The checks read the session from `--session <name>`, not from AGENT_BROWSER_SESSION." The three commands of the previous A02 (a name built from `$N`, a name held by `$S`, two sessions in one command) each print it, as do `env AGENT_BROWSER_SESSION=…` and `export`. No browser was called in any of the five | PASS |
| A02 | Row 51 | `screen-fits` no longer scans another session either | scripts/hooks/checks/screenshot-page-health.core.ts:48-50, called by screen-fits.core.ts:69 | `return command.includes(SESSION_VARIABLE) ? [] : listScreenshotFlags(command);`. It passes on the five commands with no browser call. `screenshot-page-health` runs on the same call and its message says "The checks", so the silence is announced | PASS |
| A03 | `adf025a6a`, "warn about a session variable only when a screenshot is taken" | A command that takes no screenshot gets no warning | scripts/hooks/checks/screenshot-page-health.core.ts:67 | `listScreenshotFlags(command).length > 0`. `AGENT_BROWSER_SESSION=t2050 agent-browser open http://x` and `grep -rn "AGENT_BROWSER_SESSION" scripts` both pass | PASS |
| A04 | Row 51 | A session named by `--session` is still scanned | scripts/hooks/checks/screenshot-page-health.core.ts:40-46 | `[values.slice(0, subcommand)]`. The sound page of one session passes, and the covered button of the other is named | PASS |
| A05 | Row 50, previous A03, the fixed button | "A fixed button is no longer taken for one its list scrolled away" | scripts/hooks/checks/screenshot-page-health.core.ts:21 | `if (parent === null \|\| getComputedStyle(element).position === 'fixed') return true;`. The previous failing case, a fixed button at y 300 in a 100 px `overflow: hidden` box under a clear `div`, is now named. The same button in the flow, clipped, is still left out | PASS |
| A06 | Dantotsu *Limit*, previous A03, the absolute button | "An `absolute` button placed outside the box that would clip it is not asked about." | docs/dantotsus/the-way-back-under-an-empty-row.md:76 | The limit describes the code: `isInSight` exempts `fixed` alone, and still tests an absolute button against every parent. The miss is now written down | PASS |
| A07 | Row 50 | "a button outside a box that clips it is not asked about" | scripts/hooks/checks/screenshot-page-health.core.ts:21 | A `transform` on a box makes it clip its fixed children too. **Failing case**: a `position: fixed; top: 300px` button inside a `height: 100px; overflow: hidden; transform: translateX(0)` box, under a clear `div`, is clipped and out of sight. The check answers `nobody can tap "Clip"`. A search of the `fixed` classes in the applications showed no screen known to be in that state. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware scripts/hooks/checks/screenshot-page-health.core.ts scripts/hooks/checks/screenshot-page-health.core.test.ts` | exit 0, nothing printed | PASS |
| B02 | Type assertions limited, no `any` | `grep -nwE 'any\| as [A-Za-z]+'` on both files | Nothing found | PASS |
| B03 | Standards checklist | The changed lines of both files, against the `reviewer` bullets | No finding. No changed file is under `apps/` or `infra/` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root | `pnpm exec vitest run scripts/hooks/checks/screenshot-page-health.core.test.ts scripts/hooks/checks/screen-fits.core.test.ts --reporter=verbose`, 2 files and 51 tests | 0 | PASS |
| C02 | applications | not run: no file of an application changed | none | PASS |

## D. Test coverage of spec

Each line cited was broken on purpose, one at a time, and the file restored after.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 51, previous D04: a session named by a variable is announced as not looked at, whatever form the value takes | `'says it looked at nothing when a variable names the session'` at screenshot-page-health.core.test.ts:148, with `AGENT_BROWSER_SESSION="phone-$N"`, `toEqual({ kind: 'context', text: '[page-health] Nobody looked at …' })` and `expect(runs).toEqual([])`. It fails with the condition turned off. Two sessions in one command take the same path, because the name is looked for in the whole command and no value is read | PASS |
| D02 | Row 51: the flags handed to `screen-fits` are empty in that case | The same test, `expect(listBrowserFlagsBeforeScreenshots(…)).toEqual([])` with `export AGENT_BROWSER_SESSION=a`. It fails when the function returns the flags | PASS |
| D03 | No warning without a screenshot | The same test, the `echo "AGENT_BROWSER_SESSION=a agent-browser screenshot"` command, `toEqual(PASS)`. It fails without `listScreenshotFlags(command).length > 0` | PASS |
| D04 | Row 50: a fixed button is not clipped by its list | `'names a fixed button, which no list clips'` in the table of screenshot-page-health.core.test.ts, expecting `[COVERED]`. It fails without the test of `position` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | `git log c463eca4d..HEAD --stat` lists one script and its test, three documents and a tally. None is a `*.service.ts`, a `*.repository.ts` or a `*.controller.ts` | PASS |

## Blocking findings

None.

## Non-blocking findings

- A07 — A fixed button that a transformed box really clips is called covered.

## Notes

- Both blocking findings of the previous report are fixed, and its non-blocking one is fixed for a fixed button and written as a limit for an absolute one.
- A command that names its session with `--session` and mentions `AGENT_BROWSER_SESSION` elsewhere, as in a `grep`, is not scanned either. The message says so, and running the screenshot alone scans it.

## Verdict: PASS
