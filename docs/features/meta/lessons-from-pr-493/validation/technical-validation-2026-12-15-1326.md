# Technical validation — Friction inventory of PR #493

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep, no plan by design)
- Branch: claude/lessons-from-pr-493
- Base: 1370e4811225456ae1344dccbf3205d53ef18d6d
- Run at: 2026-12-15T13:32:24Z
- Round: 1
- Reviewed: 524ac2e68a7ed561384cb4a00ae74fb1c4761100
- Touched workspaces: @borso-app/last-loop-lepin (api, cdk), root tooling (`scripts/`), docs and `.claude/`

Category A checks the inventory's `fixed:` decisions (rows 42, 53, 60, 87, 95) and `dantotsu:` decisions (rows 01, 02, 03, 08, 12) with the rows merged into them. `no-op` rows hold no claim on this diff. One extra row checks the `knowledge:` decisions, since the same diff carries them. Row 12's dantotsu is in analysis mode and ships no code, so it has one A row and no D row. Rows 42, 60 (skill half) and 95 change prose only and have no behaviour a test can assert, so they get no D row. 1 use case routed to /visual-validation; out of scope for this report (row 53, a browser-only matcher, which this run also probed by hand, see D12). No merge commit sits above the base (`git rev-list --merges` printed nothing).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01, dantotsu `the-write-time-lint-skipped-every-worktree-agent` | `resolveProjectFile` roots a worktree file at its worktree instead of returning null | scripts/hooks/checks/lint-write.core.ts:53-54 | `if (!path.startsWith(\`${root}/\`)) return null;` / `return { root: AGENT_WORKTREE_ROOT.exec(path)?.[1] ?? root, path };` | PASS |
| A02 | Row 01 | Config and file passed as absolute paths, with the worktree's own oxlint | scripts/hooks/checks/lint-write.core.ts:89-91 | `const oxlint = \`${root}/node_modules/.bin/oxlint\`;` / `const args = ['-c', \`${root}/${WRITE_CONFIG}\`, '--quiet', '--format=unix', path];`. Probed this run: a 321-line file with `window.localStorage` in this worktree's `site/src`, fed to `scripts/hooks/hook.ts` as a PostToolUse Write from the main checkout, printed `max-lines (321)` and `borso(no-browser-storage-outside-adapter)` | PASS |
| A03 | Row 01 | "The skip and its test are deleted" | scripts/hooks/checks/lint-write.core.test.ts:106 | the old `skips a subagent worktree` test is replaced by `roots a subagent worktree file at that worktree, so its paths match the override globs` | PASS |
| A04 | Row 02, dantotsu `worktree-agents-logged-friction-to-files-nobody-swept` | `log_owner` sends a branchless checkout and a `worktree-agent-*` branch to the first worktree | scripts/kaizen.sh:70-73 | `case "$(git -C "$LOG_ROOT" symbolic-ref --short -q HEAD \|\| true)" in` / `'' \| worktree-agent-*)` / `LOG_ROOT="$(git -C "$REPO_ROOT" worktree list --porcelain \| sed -n '1s/^worktree //p')" ;;`. Probed this run: this validator's worktree is on `worktree-agent-aef984d8ecf09bb57`, and its `kaizen.sh log` line landed at the end of `/home/user/borso.fr/docs/kaizen/claude/lessons-from-pr-493.md`, with no `worktree-agent-*.md` created here | PASS |
| A05 | Row 02 | The two orphan files are deleted | `git diff --name-status` | `D docs/kaizen/worktree-agent-a530b0f074764f5aa.md`, `D docs/kaizen/worktree-agent-a54f36b1bc20402d8.md`; `ls docs/kaizen \| grep worktree-agent` prints nothing | PASS |
| A06 | Row 02 | The skill no longer asks the sweep to read worktree logs | .claude/skills/after-task-kaizen/SKILL.md:57 | the `.claude/worktrees/*/docs/kaizen/*.md` sentence is removed; the line reads `request's and no other's, worktree agents' lines included.` | PASS |
| A07 | Row 02 | The brief text says lines go to the branch log in the main checkout | scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts:8 | `` `scripts/kaizen.sh log` writes to that branch's log in the main checkout.`` | PASS |
| A08 | Row 03, dantotsu `the-dev-server-ran-no-schedule` | `main.dev.ts` runs `sweepRegistrations` on the prod interval | apps/last-loop-lepin/api/src/main.dev.ts:26-39 | `() => sweepRegistrations(new Date()),` / `setInterval(() => {` / `}, REGISTRATION_SWEEP_INTERVAL_MINUTES * MILLISECONDS_PER_MINUTE);` | PASS |
| A09 | Row 03 | The interval is read from the constant the CDK stack also reads | apps/last-loop-lepin/api/src/helpers/lambda-event/lambda-event.core.ts:5; apps/last-loop-lepin/cdk/lib/stack.ts:51 | `export const REGISTRATION_SWEEP_INTERVAL_MINUTES = 1;` / `const REGISTRATION_SWEEP_INTERVAL = Duration.minutes(REGISTRATION_SWEEP_INTERVAL_MINUTES);` | PASS |
| A10 | Rows 04 to 06 merged into row 03 | The `registration-open` fixture finishes lepin-2026 when it exists | apps/last-loop-lepin/api/src/__test/test-seed.service.ts:143-150 | `if ((await getEditionOrNull(EDITION_SLUG)) === null) return;` / `await transitionEditionStatus(EDITION_SLUG, 'finished');` / `await retireRaceEdition();` | PASS |
| A11 | Row 08, dantotsu `the-app-icons-drawn-when-the-logo-board-was-missing` | The art check covers `apps/*/site/public/**/*.svg`, and in an `.svg` any drawing element counts | scripts/hooks/checks/no-hand-drawn-art.core.ts:6, 8, 47-49 | `public\/.*\.svg)$/u` / `const DRAWING_ELEMENT = /<(?:path\|circle\|rect\|ellipse\|polygon\|polyline\|line\|text)\b/u;` / `return PATH_DATA.test(written) \|\| (file.endsWith('.svg') && DRAWING_ELEMENT.test(written));` | PASS |
| A12 | Rows 08, 09 | For Bash it reads the command and finds the target from a redirect, `tee`, python `open(..., 'w')` or node `writeFile`; `@AssetSource` still clears | scripts/hooks/checks/no-hand-drawn-art.core.ts:9-13, 34, 39-43, 63-64 | `/(?<=(?:>\|\btee\s+(?:-a\s+)?)\s*['"]?)[^\s'"<>\|;&()]+/gu,` / `readString(toolInput['command']),` / `if (file === undefined \|\| written.includes(ASSET_SOURCE)) return PASS;` | PASS |
| A13 | Row 12, dantotsu `twelve-visual-runs-each-reopened-by-the-last-fix` | Analysis mode, no code, one question to the operator | docs/dantotsus/twelve-visual-runs-each-reopened-by-the-last-fix.md:68 | `None in code yet. This entry is in analysis mode`; three options listed under *Eradication* | PASS |
| A14 | Row 42 | `/visual-validation` step 4 renders the boards with `/artifact-emulator` and hands the validator PNGs | .claude/skills/visual-validation/SKILL.md:53-59; .claude/agents/visual-validator.md:20-21; .claude/skills/visual-validation/template.md:26 | `` `/artifact-emulator` (type files plus `project/`, one `--click` per `` / `` as `design_screenshots`. If the emulator stops, pass none and say so. `` / `` - `design_screenshots`, when given: the boards of that design as rendered by the Design viewer. `` | PASS |
| A15 | Row 53 | `phone.sh touch 'text=VALIDER'` taps an uppercased Valider: the matcher also compares `innerText` | scripts/browser/cdp-session.ts:92 | `[element.getAttribute('aria-label'), element.textContent, element.innerText].some(`; usage text updated at touch-tap.ts:30 and touch-drag.ts:35 | PASS |
| A16 | Row 60 | The skill asks the shipping session for its operator messages, and the script reads that session's own transcript | .claude/skills/after-task-kaizen/SKILL.md:65-69; scripts/kaizen/operator-messages.ts:16-22 | `` Run `pnpm exec tsx scripts/kaizen/operator-messages.ts` in the shipping `` / `` parent: send `@parent` one message asking it to run the script `` / `const transcripts = globSync(\`*/${sessionId}.jsonl\`, { cwd: projects });`. Probed this run against this session's own transcript: it printed `[operator-messages] 1 transcript(s) read, 1089 line(s)`, and the fields it parses (`isMeta`, `isSidechain`, `clientPlatform`, `textNotTyped`, `timestamp`) appear on real `user` lines of that file | PASS |
| A17 | Row 87 | The dispatch check also matches the skill names without a slash | scripts/hooks/checks/validation-runs-as-its-agent.core.ts:11 | `const validation = VALIDATIONS.find(({ skill }) => prompt.includes(skill));` | PASS |
| A18 | Row 95 | The four PR #493 ADRs are stamped `accepted` | docs/adr/2026-12-11T1737…T1740-*.md:3 | `- **Status:** accepted` in all four | PASS |
| A19 | `knowledge:` decisions (rows 24, 25, 32, 44, 45, 46, 50, 53, 55, 58, 59, 61, 66, 68, 71, 80, 104) | Each lesson is in the named entry | docs/knowledge/agent-browser-cli-quirks.md | Row 44 says `knowledge: agent-browser-cli-quirks` for "Clipboard read is denied in headless Chromium". `grep -rn -i clipboard docs/knowledge/agent-browser-cli-quirks.md` prints nothing, and no other knowledge entry describes it, so the next validator that reaches for the clipboard meets the same denial with no entry printed. Rows 55 (English locale) and 58 (the `phone` session's own cookies) name the same file, but their lessons live in `driving-previews-with-agent-browser-and-argent.md:81` and `:98`, which already held them. The other knowledge rows are in the diff | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 20 changed `.ts` files | no output, exit 0 | PASS |
| B02 | knip clean | `pnpm exec knip` | no output, exit 0 (the removed `readSavedPage`, `listListedPages`, `listLoggedLines` leave no unused export) | PASS |
| B03 | Typecheck | `pnpm --filter @borso-app/last-loop-lepin run typecheck`; `pnpm run typecheck:tooling` | exit 0 and exit 0 | PASS |
| B04 | No abbreviations / 1-letter locals | read in full: test-seed.service.ts, lambda-event.core.ts, main.dev.ts, stack.ts hunk, lint-write.core.ts, no-hand-drawn-art.core.ts, validation-runs-as-its-agent.core.ts, operator-messages.core.ts, operator-messages.ts | none found; new names `retireRaceEdition`, `runScheduledSweep`, `listWrittenFiles`, `isDrawing`, `userLineSchema` say what they hold | PASS |
| B05 | Magic numbers named | same files | `MILLISECONDS_PER_MINUTE = 60_000` (main.dev.ts:11), `REGISTRATION_SWEEP_INTERVAL_MINUTES = 1` (lambda-event.core.ts:5); no bare literal added | PASS |
| B06 | No assertions beyond `as const` / `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nE ' as [A-Za-z{]'` on the changed source files | none found | PASS |
| B07 | `noUncheckedIndexedAccess` | read the new indexed accesses | `AGENT_WORKTREE_ROOT.exec(path)?.[1] ?? root` (lint-write.core.ts:54) is guarded; `[...command.matchAll(pattern)].map(([path]) => path)` takes index 0 of a match, always present | PASS |
| B08 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found (no site file changed) | PASS |
| B09 | Standards checklist: "`reviewer` checks that a comment documents something the code cannot say" (01-naming) | read kaizen.sh:23-28, 65-67 and the `@BlueprintDescription` at main.dev.ts:17 | each states a why the code cannot (throwaway branch, O_APPEND sharing, the dev/prod parity the blueprint promises); no history note | PASS |
| B10 | Standards checklist: "`reviewer` checks that untrusted input is parsed with Zod rather than annotated into shape" (03-typing) | operator-messages.core.ts:17-24, 79 | each transcript line goes through `userLineSchema.safeParse(raw)`; the adapter keeps `JSON.parse(line)` typed `unknown` | PASS |
| B11 | Standards checklist: "`reviewer` checks that a file name says what the file holds" and the verb table (`get…` throws, `find…` returns null) (01-naming) | test-seed.service.ts:144 | `getEditionOrNull` returns null by its own name, already in `edition.service.ts:101`; `retireRaceEdition` returns `void` and writes; no new file | PASS |
| B12 | Standards checklist: "`reviewer` checks that a test name states the behaviour and the condition" (10-testing) | the added test titles | `finishes the live race edition when registration-open is seeded, so the 2027 edition becomes current` (test-seed.controller.test.ts:65); `refuses a brief that names the skill without its slash, as on PR #493` (validation-runs-as-its-agent.core.test.ts:50) | PASS |
| B13 | Standards checklist: multi-table write in one service transaction (04, 11) | test-seed.service.ts:148-155 | the fixture's writes are pre-existing sequential test-seed calls; the diff adds one single-row status update; no new multi-table workflow | PASS |
| B14 | Blueprint shape | main.dev.ts is the `api-dev-entrypoint` blueprint itself | the description gains the scheduled-job property and the file now holds it | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin core | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed 1370e4811225456ae1344dccbf3205d53ef18d6d --coverage --reporter=verbose` | 0 (2 files, 24 tests: `cdk/test/stack.test.ts`, `api/src/helpers/lambda-event/lambda-event.core.test.ts`; coverage 100%) | PASS |
| C02 | @borso-app/last-loop-lepin back-e2e | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 1370e4811225456ae1344dccbf3205d53ef18d6d --reporter=verbose` | 0 (18 files, 187 tests, including `api/src/__test/test-seed.controller.test.ts`) | PASS |
| C03 | root tooling | `pnpm exec vitest run --changed 1370e4811225456ae1344dccbf3205d53ef18d6d --coverage --reporter=verbose` | 0 (6 files, 100 tests: lint-write, no-hand-drawn-art, validation-runs-as-its-agent, worktree-agent-starts-on-branch, kaizen, operator-messages; coverage 100% on the five `.core.ts`) | PASS |
| C04 | mutation | `scripts/mutate-changed.sh 1370e4811225456ae1344dccbf3205d53ef18d6d apps/last-loop-lepin scripts` | 0 (lambda-event.core.ts 1/1; lint-write 160, no-hand-drawn-art 77, validation-runs-as-its-agent 60, worktree-agent-starts-on-branch 49, operator-messages 99 killed; 0 survived) | PASS |
| C05 | `*.utils.ts` siblings | every `*.utils.ts` under `apps/last-loop-lepin` and `scripts/` has a `*.utils.test.ts` | 31 files, none missing | PASS |
| C06 | lockfile | the diff changes neither `pnpm-lock.yaml` nor the catalog | not applicable | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 01: a worktree file resolves to its worktree root | `roots a subagent worktree file at that worktree, so its paths match the override globs` at scripts/hooks/checks/lint-write.core.test.ts:106; assertion `root: '/repo/.claude/worktrees/agent-1',` (:110) | PASS |
| D02 | Row 01: a worktree file is linted with that worktree's oxlint and config, as absolute paths | `lints a subagent worktree file with that worktree own oxlint and config` at lint-write.core.test.ts:146; assertion `expect(calls.at(-1)).toEqual({ command: \`${worktree}/node_modules/.bin/oxlint\`, …` (:155) | PASS |
| D03 | Row 02: a `worktree-agent-*` branch logs into the main checkout's log | `writes a worktree agent's line into the log of the checkout it came from, never a file of its throwaway branch` at scripts/kaizen.test.ts:202; assertion `readFileSync(join(repository.directory, FRICTION_LOG), 'utf8')).toContain(` (:208) | PASS |
| D04 | Row 02: no `worktree-agent-*.md` is created | same test; assertion `expect(existsSync(join(worktree, 'docs/kaizen/worktree-agent-x.md'))).toBe(false);` (:211) | PASS |
| D05 | Row 03: the dev server runs the registration sweep on an interval | (none found). Delete the `setInterval(…)` block at main.dev.ts:37-39 and every test still passes: no test imports `main.dev.ts`, and `stack.test.ts:421` pins only the CDK half (`ScheduleExpression: 'rate(1 minute)'`) | FAIL (non-blocking) |
| D06 | Rows 03 and 04: seeding `registration-open` after a race fixture finishes lepin-2026 and makes lepin-2027 current | `finishes the live race edition when registration-open is seeded, so the 2027 edition becomes current` at apps/last-loop-lepin/api/src/__test/test-seed.controller.test.ts:65; assertions `toBe('finished')` (:71) and `toMatchObject({ edition: { slug: 'lepin-2027' } })` (:73) | PASS |
| D07 | Row 04: seeding `registration-open` on an empty database still works | `seeds registration-open on an empty database` at test-seed.controller.test.ts:76; assertion `expect(await findEditionBySlug('lepin-2026')).toBeNull();` (:78) | PASS |
| D08 | Row 08: the exact PR #493 favicon, written to `site/public`, is refused | `refuses a drawing written through %s` case `a Write of the favicon PR #493 invented, made of shapes in site/public` at scripts/hooks/checks/no-hand-drawn-art.core.test.ts:67; assertion `.kind).toBe('refuse');` (:101) | PASS |
| D09 | Row 08: the same favicon with `@AssetSource` passes | case `the PR #493 favicon once it names its source` at no-hand-drawn-art.core.test.ts:133; assertion `toBe(PASS)` (:156) | PASS |
| D10 | Row 09: a Bash heredoc into `site/src` with path data is refused | case `a Bash heredoc into a relative site/src path` at no-hand-drawn-art.core.test.ts:72; assertion at :101. Redirect, `tee`, `tee -a`, python `open(…,'w')`, `writeFileSync` and `writeFile` each have a case (:76-99), and read-only Bash calls pass (:163-177) | PASS |
| D11 | Row 60: the script keeps the operator's typed lines and drops meta, side-chain and seeded lines of a transcript | `keeps a typed message, as a string or as text blocks` at scripts/kaizen/operator-messages.core.test.ts:16; `drops a meta line …` (:113); `drops %s` with `{ isSidechain: true }` and `clientPlatform: 'claude_code_mcp_seed'` (:126-132); assertion `toEqual([])` (:132) | PASS |
| D12 | Row 53: `text=VALIDER` finds a button whose DOM text is "Valider" under CSS uppercase | routed to /visual-validation. No repository test runs `FIRST_VISIBLE_SCRIPT` in a browser. Probed by hand this run: a page with `<button style="text-transform:uppercase">Valider</button>`, `agent-browser eval` of the script returned `"v,v"` for `text=VALIDER` and `text=Valider` | routed to /visual-validation |
| D13 | Row 87: a brief naming the skill without the slash is refused | `refuses a brief that names the skill without its slash, as on PR #493` at scripts/hooks/checks/validation-runs-as-its-agent.core.test.ts:50; assertion `toMatchObject({ kind: 'refuse' })` (:56) | PASS |
| D14 | Row 87: a brief that only says the main session validates afterwards passes | `lets a brief through that only says the main session validates afterwards` at validation-runs-as-its-agent.core.test.ts:59 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `retireRaceEdition` → `transitionEditionStatus` → `updateEditionStatus` (apps/last-loop-lepin/api/src/__test/test-seed.service.ts:143-146) | Check-then-write | Reads `getEditionOrNull(EDITION_SLUG)`, then writes status `'finished'`. Two seeds at once both write the same target value, and `transitionEditionStatus` returns early when `edition.status === status` (edition.service.ts:161). No limit, count or uniqueness rides on the read; the route is the test-seed controller, absent from prod | PASS |
| E02 | `setInterval` in apps/last-loop-lepin/api/src/main.dev.ts:37-39 | Per-process state | A module-level timer in the dev entrypoint only. Prod keeps the EventBridge schedule (stack.ts:51). The sweep's own concurrency rules are held and tested pre-existing (registration/INVARIANTS.md:109-110, `shotgun-claim.service.test.ts` › never deletes a click claimed between the read and the delete of the sweep) | PASS |
| E03 | `scripts/kaizen.sh` log append (scripts/kaizen.sh:100-108), now shared by the main session and every worktree agent | Shared file written by several processes | First line created under `set -C` (noclobber), so two first writers cannot truncate each other; each entry is one `printf … >> "$file"` with newlines collapsed (:106-108). Not a database write and no key; structural | PASS |
| E04 | No other write path | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` | only test-seed.service.ts changed (E01) | PASS |

## Blocking findings

- none

## Non-blocking findings

- A19 — Inventory row 44 says the clipboard lesson goes into `agent-browser-cli-quirks`, and no knowledge entry holds it; rows 55 and 58 name that file while their lessons live in `driving-previews-with-agent-browser-and-argent.md`.
- D05 — Nothing tests that the dev server runs the registration sweep; removing the `setInterval` block at main.dev.ts:37-39 leaves every test green, although the dantotsu calls it a level 1 eradication.

## Notes

- `docs/dantotsus/the-dev-server-ran-no-schedule.md` lists, as a similar instance, every app whose `cdk/` schedules a job. `apps/pragma/cdk/lib/stack.ts:165` schedules `StreakReminderSchedule`, and `apps/pragma/api/src/main.dev.ts` runs no such job. The edited `api-dev-entrypoint` blueprint now promises "A job the deployed stack schedules runs here on a timer". Should pragma's dev entrypoint run its streak reminder too, or is a daily cron out of the blueprint's scope?
- `scripts/kaizen/operator-messages.ts:17-21` runs `JSON.parse` on every line of the live session's own transcript. Can the last line be half-written while the session that owns it runs the script, and would the script then throw instead of printing?
- `/artifact-emulator`, which `/visual-validation` step 4 now calls, exists under `/root/.claude/skills/synced/`, not in `.claude/skills/` (measured with `ls`). Is it present in every session the skill runs in? Logged to the branch's friction log.
- `validation-runs-as-its-agent` now matches `technical-validation` anywhere in a non-validator brief. A fix-round brief that cites `validation/technical-validation-<ts>.md` was already refused before this change, since that path contains `/technical-validation` and the old check was `prompt.includes(`/${skill}`)` (inferred from the base code, not probed), so this is not a new refusal.
- E03 relies on a single `printf >>` being one write. No test fires two `kaizen.sh log` calls at once. Is a concurrent-append test worth adding now that every agent shares the file?

## Verdict: PASS
