# Technical validation — Friction inventory of PR #557

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, by design for a kaizen sweep
- Branch: claude/lessons-from-pr-557
- Base: aeafd65417e2bdd1cf1987fa704d393dbe68807f
- Run at: 2026-12-22T23:46:00Z
- Round: 1
- Reviewed: 771a9884fe460bd5f206252c00ae6245852be09f
- Touched workspaces: @borso-app/borsouvertures, plus `scripts/`, `.github/`, `.husky/`, `.claude/agents/` and `docs/`

Category A holds one row per `fixed:` and `dantotsu:` decision. `no-op`, `merge into` and `knowledge` decisions carry no code claim and have no row, except the `check-*` gates over their documents in B. 0 use cases routed to /visual-validation; out of scope for this report. Every probe below was planted, run and restored, and `git status --short` was empty afterwards.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 01, 02 | One look is kept and board screens fit in one glance | shipped in PR #557, below the base | Commits exist: `ef37cb4e7` "fit every board screen in one glance", `9b42a84b4` "keep one look…", which deletes `looks.utils.ts` and `LookPicker.tsx`. Read from subject and stat, not re-reviewed | PASS |
| A02 | 03 | A mission counts right answers only | apps/borsouvertures/site/src/coach/mission.core.ts:135 | `event.calendarDay === input.today && event.outcome === 'recalled'` | PASS |
| A03 | 05 | The coach's width comes from his room's height | apps/borsouvertures/site/src/components/molecules/CoachScene.tsx:31,34 | `[container:coach-room/size]`, `w-[min(var(--widest-coach),70cqh-1.85rem)]` | PASS |
| A04 | 05 | The visual validator sweeps heights, not a list of sizes | .claude/agents/visual-validator.md:74 | `measures every pair of boxes at each height from 550 to 960 px in steps of 20` | PASS |
| A05 | 07 | No animation runs under a band | apps/borsouvertures/site/src/components/molecules/CoachScene.tsx:37 | `[body:has([data-band])_&_*]:animate-none` | PASS |
| A06 | 08 | The schema refuses a plan outside the catalogue | apps/borsouvertures/scripts/training/written-content.schema.ts:131-138 | `if (catalogueIds.has(id)) continue;` … `is not in the catalogue of plans` | PASS |
| A07 | 09 | A rated card cannot leave the content without its rating being kept | apps/borsouvertures/site/src/ratings/retired-cards.core.test.ts:40-45 | `toMatchFileSnapshot('./__snapshots__/rated-card-ids.txt')`. With `save-your-pawn-structure` taken off the retired list, the test fails with `- strategy:save-your-pawn-structure`, as the dantotsu says | PASS |
| A08 | 11 | `vitest.config.ts` reruns the tests when content changes | apps/borsouvertures/vitest.config.ts:5 | `'**/content/**/*.json'`. Failing case: in an agent worktree (`/home/user/borso.fr/.claude/worktrees/<agent>`), change `content/training/strategy.json`, then `pnpm exec vitest list --project core --changed HEAD --filesOnly`. It selects 22 files and not `scripts/training/training-content.test.ts`, the very test the friction line of 22:19 named. Vitest matches the absolute path with picomatch, whose `**` skips a folder starting with a dot. Measured with the same matcher: `/home/user/borso.fr/apps/…/strategy.json` is true, `/home/user/borso.fr/.claude/worktrees/a/apps/…/strategy.json` is false. The technical validator always runs in such a worktree, so the row stays open for the agent that logged it. The existing `**/{vitest,vite}.config.*` pattern fails there the same way | FAIL (blocking) |
| A09 | 12 | A property the site reads and nothing declares fails the commit | scripts/check-stylesheet-contents.sh:304-312 | Plain form holds: `h-(--border-gone)` planted in `MissionRow.tsx` prints `reads a property nothing declares: --border-gone`, exit 1. Failing case: `border-b-(length:--border-gone)` planted at `MissionRow.tsx:58` in place of `--border-mission-rule` exits 0. The pattern `'\(--[a-z0-9-]+,?'` wants `--` right after the parenthesis, so Tailwind's type hint hides the name. The form is in use: `MissionRow.tsx:58`, `BrandMark.tsx:6`, `buttonStyles.ts:11`, and four talos components with `text-(length:--text-focus)`. Removing `--border-mission-rule` from `tokens.css` would ship the same silent loss as row 12. The dantotsu lists the forms it does not read and omits this one | FAIL (blocking) |
| A10 | 12 | One stylesheet per app is still refused | scripts/check-stylesheet-contents.sh:298-302 | `cut -d/ -f1,2 \| uniq -d`. A second `.css` added to borso-fr prints `apps/borso-fr ships more than one stylesheet`, exit 1 | PASS |
| A11 | 13 | A second agent gets its own site, and "one API can answer both" | scripts/dev-server.sh:70-79 | `command="$SITE_ALONE"`. Failing case: `start last-loop-lepin --as tv-one` gives 5173, `--as tv-two` gives 5174. `POST /api/shotgun-requests` and `POST /api/auth/password/sign-up` from 5174 with the browser's own `Origin: http://localhost:5174` answer `403 {"error":"origin rejected"}`. The same calls from 5173 reach validation (400). `dev:api` sets `ALLOWED_ORIGIN=http://localhost:5173` (apps/last-loop-lepin/package.json:9). The second site reads, and every write behind the origin check is refused, with no word of it in the script's message. borsouvertures and pragma password sign-in work from the second site (measured 200). Pragma's passkeys accept `WEBAUTHN_ORIGIN=http://localhost:5174` alone (read, not run) | FAIL (blocking) |
| A12 | 13 | "prints the site URL once site and API answer" (scripts/dev-server.sh:4) | scripts/dev-server.sh:65-68,91 | `serves_site_alone "$LOG_FILE" \|\|` makes `api_answers` true without looking at any API. Two failing cases, run on borsouvertures. (1) `start --as tv-one`, `stop --as tv-one`, `start --as tv-two` again: exit 0 and a URL, and `/api/health` through it answers 500, with only "already runs". (2) `--as tv-two` started half a second after `--as tv-one`: exit 0 and a URL whose `/api/health` answers 500 until the first is ready, and the message reads `already runs at , and` with no URL | FAIL (blocking) |
| A13 | 14 | An open pull request's unknown app keeps the sweep green, a closed one fails loud | .github/workflows/cleanup-orphans.yml:84-93 | `if ! grep -qx "$app" <<<"$all_apps"; then unknown_app_stacks+=("$stack")` now sits under `CLOSED\|MERGED)`. Run with `aws`, `gh` and `pnpm` stubbed: `archipel-pr-556` open exits 0, `archipel-pr-9` closed exits 1, `pragma-pr-9` closed is destroyed, exit 0 | PASS |
| A14 | 15 | The definition names `test:core`, "which each app defines" | .claude/agents/technical-validator.md:88 | `pnpm --filter <pkg> run test:core --changed <base> --coverage --reporter=verbose`. Every `apps/*/package.json` has the script. Exit 0 on borso-fr | PASS |
| A15 | 16 | The probed file is copied aside and back | .claude/agents/technical-validator.md:124 | `Copy it to your scratchpad first and copy it back before the next probe` | PASS |
| A16 | 17 | `coverBeforeScroll` prints what covered the target | scripts/browser/touch-tap.ts:52-54 | `window.${COVER_BEFORE_SCROLL_GLOBAL} = ${COVER_SCRIPT};` before `scrollIntoView`. On a page with a fixed bar over a button it prints `<div id="bar" …>` while the tap still succeeds | PASS |
| A17 | 34, 40 | Screens sized on the height left, and a game's arrows clear the board | shipped in PR #557, below the base | `176f3aff9` "size the screens on the height left between the insets", `22d7802bf` "the arrows of a game clear both the board and the bar". Read from message and stat | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the three changed `.ts` files | exit 0, no output | PASS |
| B02 | No assertion beyond `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` and reading the diff | no match | PASS |
| B03 | Format, workflow and shell syntax | `oxfmt --check` on the `.ts` files, `actionlint` on both workflows, `bash -n` on both scripts | exit 0 each | PASS |
| B04 | Repository gates over the documents | `check-named-paths-exist`, `check-coupled-lists`, `check-instructions-name-installed-tools`, `check-knowledge-triggers`, `check-dated-records-are-append-only`, `check-docs-are-english`, `check-negative-claims-are-dated`, `check-no-racy-pipelines`, `check-spec-records`, `check-package-scripts-are-commands`, `check-frontend-env-vars`, `check-dantotsu-front-matter.ts`, `working-conditions.ts` | exit 0 for each `check-*.sh`; the two `.ts` runs printed their success line | PASS |
| B05 | Standards checklist: "a new check in `.husky/pre-commit` declares a scope naming everything it reads … that it fits the budget" | .husky/pre-commit:293 read, script timed | `'\.(css\|tsx?)$'` covers the files it reads, removals included; 0.16 s measured; whole-tree run kept at .github/workflows/ci.yml:106 | PASS |
| B06 | A printed output is documented where its reader looks | scripts/browser/touch-tap.ts:19-31 | `USAGE` never names `coverBeforeScroll`, and a target off the screen before the scroll prints `"nothing"`, which reads as "nothing covers it" (measured on an off-screen button). An uncovered visible target prints `null`. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B07 | "No invented numbers" | docs/features/meta/lessons-from-pr-557/cost.md:3 | `$121.80 (15,225,896 tokens)` at $8 per million is $121.81. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed aeafd65417e2bdd1cf1987fa704d393dbe68807f --coverage --reporter=verbose`: `retired-cards.core.test.ts`, 3 passed | 0 | PASS |
| C02 | @borso-app/borsouvertures e2e | not run: no api/ or domain/ file changed | - | PASS |
| C03 | scripts | `pnpm exec vitest run scripts/browser/touch-tap.core.test.ts scripts/browser/touch-drag.core.test.ts scripts/hooks/checks/no-broad-kill.core.test.ts --reporter=verbose`: 76 passed | 0 | PASS |
| C04 | @borso-app/borsouvertures mutation | `scripts/mutate-changed.sh aeafd65417e2bdd1cf1987fa704d393dbe68807f apps/borsouvertures`: 0 survived (`retired-cards.core.ts` counts no scored mutant). Its dry run over the whole core suite passed, 2462 tests | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 09: a card leaving the content without joining the retired list fails | `it('rates every card ever shipped, so a line may join this snapshot and never leave it')` at retired-cards.core.test.ts:40; fails on `toMatchFileSnapshot(` | PASS |
| D02 | 09: a retired card keeps points, streak and rating | `it('keeps the points, the streak and the rating a card gave before it left')` at retired-cards.core.test.ts:25; fails on `expect(withContent).toBe(111)` (94 with one entry removed) | PASS |
| D03 | 09: no card is both retired and in the content | `it('lists no card the content still holds')` at retired-cards.core.test.ts:36; `.toEqual([])` | PASS |
| D04 | 11: a content change selects the content tests | none; the probe of A08 shows it false in an agent worktree. Counted once, under A08 | FAIL (blocking) |
| D05 | 12, 13, 17: the stylesheet gate, the dev-server script and `coverBeforeScroll` | no automated test. The inventory asks for none, and the probes of A09 to A12 and A16 stand in. Sibling gates have one, such as `scripts/check-app-registration.test.ts` | FAIL (non-blocking) |
| D06 | 14: the orphan sweep | **structural:** the slug is read only inside `CLOSED\|MERGED)`, cleanup-orphans.yml:86-92, and the stubbed run of A13 | PASS |
| D07 | 15, 16: the validator's definition | **structural:** text an agent reads, technical-validator.md:88 and :124 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep server state? | `git diff <base>...HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing | PASS |

## Blocking findings

- A08, D04 — The content rerun trigger never fires in a checkout under `.claude/worktrees/`, where the validator runs, so `training-content.test.ts` is still not selected.
- A09 — The undeclared-property gate misses Tailwind's typed form `(length:--name)` and `(image:--name)`, used in borsouvertures and talos.
- A11 — From a second last-loop-lepin site, writes answer 403 `origin rejected`, so one API does not answer both.
- A12 — `dev-server.sh start` prints a URL and exits 0 for a second site whose API is stopped or not started yet.

## Non-blocking findings

- B06 — `coverBeforeScroll` is absent from the usage text, and prints `"nothing"` for a target that was off the screen.
- B07 — $121.80 should read $121.81.
- D05 — The stylesheet gate, the dev-server script and the new touch field have no automated test.

## Notes

- A01 and A17 cite commits merged with PR #557, below the base. They were checked to exist and to say what the row claims, not reviewed again.
- When both sites start at once, the second can take port 5173 and the first 5174 (seen on borsouvertures). Would last-loop-lepin's first, whole server then be the one refused? Not run.
- The snapshot test's name says "every card ever shipped" while tactics, opening moves and names are outside it. The dantotsu states that limit. Should the test name state it too?

## Verdict: FAIL
