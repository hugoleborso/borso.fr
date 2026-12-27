# Technical validation — Friction inventory of PR #595, the fixes since 897d17a83

- Spec: [`../inventory.md`](../inventory.md), rows 50 to 52, with the dantotsu the diff edits
- Plan: none, a kaizen sweep has none
- Branch: claude/lessons-from-pr-595
- Base: 897d17a834a38dc006d01a1627a82566f483d848
- Run at: 2026-12-26T20:41:00Z
- Round: 2
- Reviewed: c463eca4d5d875dff16d824a9ac2e385bd7201fc
- Touched workspaces: the root, for `scripts/`

This round reads the one commit since [`technical-validation-2026-12-26-2024.md`](./technical-validation-2026-12-26-2024.md). The other rows stand in the earlier reports and are left out. The commit dismisses no finding. It adds one thing round 1 did not ask for, the session read from a variable (row 51), which gets its own rows in A and D. Row 52 is `no-op` and changes no code. 0 use cases routed to /visual-validation.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, a button clipped by its list is called covered | `c463eca4d` scripts/hooks/checks/screenshot-page-health.core.ts:19-25 and :32, `const isClipped = getComputedStyle(parent).overflow !== 'visible' && (x < left \|\| x > right \|\| y < top \|\| y > bottom);`. The round-1 case was replayed on the dev server: `/setlists/<id>/order` with 25 songs, at 375x553, 390x650, 412x720 and 1280x720, scrolled by 0, 130 and 265 px, answers `[]` twelve times. The gear page at 667x375 answers `[]`, and still names the arrow once `pointer-events-none` is removed | PASS |
| R02 | D07, no test clips a control by a list | `c463eca4d` scripts/hooks/checks/screenshot-page-health.core.test.ts:185-188, `'accepts a button a list scrolled down past'`, `up past`, `left of`, `right of`, and `toEqual(findings)`. All four fail without `isInSight`, and each of the four comparisons removed alone fails one | PASS |
| R03 | A04, "reports no other" does not hold with a long setlist | `c463eca4d` docs/dantotsus/the-way-back-under-an-empty-row.md:74, "134 states", "one of them a line-up of 25 songs". The long list answers `[]` here (R01). The count of 134 was not replayed | PASS |
| R04 | A05, a drawing is called invisible, against the *Limit* | `c463eca4d` screenshot-page-health.core.ts:33 and the dantotsu:76, "A drawing with none is, and it hides the button as well". The round-1 page now answers `nobody can tap "Under a drawing", which a rect with no background covers` | PASS |
| R05 | D08, no test names a control by its `aria-label` | `c463eca4d` screenshot-page-health.core.test.ts:178, `'names the button by its label'`. It fails with `control.getAttribute('aria-label') \|\|` removed | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 51 | "both checks read `AGENT_BROWSER_SESSION`", when it is a plain value and the command names one session | scripts/hooks/checks/screenshot-page-health.core.ts:41-42, called by screen-fits.core.ts:69 | `const sessionFlags = session === undefined ? [] : ['--session', session];`. Run against real sessions, `AGENT_BROWSER_SESSION=tl2037 agent-browser screenshot …` evaluates `--session tl2037` and passes. An explicit `--session` comes after it, and agent-browser keeps the last | PASS |
| A02 | Row 51 | The same claim, when the value holds a shell variable or the command names two sessions | scripts/hooks/checks/screenshot-page-health.core.ts:7 and :41 | `/\bAGENT_BROWSER_SESSION=["']?([\w-]+)/u` runs once over the raw text of the whole command. **Failing cases**, each run through the check with real browsers. (1) `N=2; AGENT_BROWSER_SESSION="tl2037-$N" agent-browser screenshot /tmp/b.png`, with a sound page in `tl2037-2`: the check opens a new browser named `tl2037-`, and prints "The page in that screenshot is broken […] A validation row this screenshot evidences FAILs […] the tab in front is blank". (2) `S=tl2037; AGENT_BROWSER_SESSION=$S agent-browser screenshot /tmp/a.png`: it reads the default session and prints the same, which is the friction of row 51 unchanged. (3) `AGENT_BROWSER_SESSION=tl2037 agent-browser screenshot a.png; AGENT_BROWSER_SESSION=tl2037-2 agent-browser screenshot b.png`, with a covered button in the second: `tl2037` is scanned twice, `tl2037-2` never, and the check passes. `listShellCalls` already parses the command and resolves variables, but does not hand out a call's own assignments. Introduced: this branch; Fix size: one file, or two if `ShellCall` carries the assignments | FAIL (blocking) |
| A03 | Row 50 | "a button outside a box that clips it is not asked about" | scripts/hooks/checks/screenshot-page-health.core.ts:19-25 | `isInSight` walks every parent, and a box does not clip a `position: fixed` child, nor an absolute one placed against an ancestor further out. **Failing case**: a `position: fixed` button at y 300 inside a `height: 100px; overflow: hidden` box, under a transparent `div`, is in sight and cannot be tapped. The check answers `[]`, and named it before this commit. The same holds for an absolute button. It misses a fault and accuses no sound page. No screen of the repository was found in that state. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware scripts/hooks/checks/screenshot-page-health.core.ts scripts/hooks/checks/screenshot-page-health.core.test.ts` | exit 0, nothing printed | PASS |
| B02 | Type assertions limited, no `any` | `grep -nw any` and `grep -nE ' as [A-Za-z]'` on both files | No `any`. The two ` as ` found are words of test titles | PASS |
| B03 | Standards checklist | The changed lines of both files, against every `reviewer` bullet | No finding. No changed file is under `apps/` or `infra/` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root | `pnpm exec vitest run scripts/hooks/checks/screenshot-page-health.core.test.ts scripts/hooks/checks/screen-fits.core.test.ts --reporter=verbose`, 2 files and 50 tests | 0 | PASS |
| C02 | applications | not run: no file of an application changed | none | PASS |

## D. Test coverage of spec

Each line cited was broken on purpose, one at a time, and the file restored after.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 50: a button outside a box that clips it is left out | See R02 | PASS |
| D02 | Row 50: a button the list shows, or past a box that clips nothing, is still named | `'names a button inside a list that shows it'` at screenshot-page-health.core.test.ts:179 and `'names a button past a box that clips nothing'` at :181, `toEqual(findings)`. The second fails without the test of `overflow` | PASS |
| D03 | Row 51: the session a plain variable names is scanned | `'scans the session a variable names, as the screenshot did'` at screenshot-page-health.core.test.ts:144, `expect(runs[0]).toEqual(['agent-browser', '--session', 'phone', 'eval', '<scan>'])` at :147. It fails without `sessionFlags`. `screen-fits` calls the same function | PASS |
| D04 | Row 51: each screenshot is scanned in its own session, whatever form the value takes | None found. The one test holds one literal value and one screenshot. The three commands of A02 are the missing cases | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | `git diff 897d17a83..HEAD --stat` lists two scripts, three documents, a log and a tally. None is a `*.service.ts`, a `*.repository.ts` or a `*.controller.ts` | PASS |

## Blocking findings

- A02 — The session is read once, as raw text, for the whole command. A name holding a shell variable makes the check call a sound page blank, and a second session in one command is never scanned.
- D04 — No test holds a session name built from a variable, or two sessions in one command.

## Non-blocking findings

- A03 — A fixed or absolute button inside a box that does not clip it is now left out, although it is in sight and covered.

## Notes

- All five round-1 findings are fixed.
- The 134 states of the dantotsu were not replayed. This review ran the setlist and its order page, the home page and the gear.
- Row 52 says the validator "read the gear stage alone". That was not checked, and nothing in the code depends on it.

## Verdict: FAIL
