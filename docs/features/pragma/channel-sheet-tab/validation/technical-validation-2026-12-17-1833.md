# Technical validation — Channels tab on its own, with a text export

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, passed as `none`)
- Branch: claude/quirky-allen-ltmsgr
- Base: 0bffcc0b645197d57ebee046b75e64a72a45d74b
- Run at: 2026-12-17T18:36:00Z
- Round: 2
- Reviewed: bf2d99c1584700759111eee9dfdcff097e86bbdb
- Touched workspaces: @borso-app/pragma (site only)

Round 2 reads `git diff 74aeb199973e1e24fce70918bffd5c8767b95fd0..HEAD`, one commit (`bf2d99c15`). It changes `apps/pragma/site/src/lib/copy-text.hook.ts` (drops `@Feature setlists`), `apps/pragma/site/src/routes/sessions/SessionGearPage.test.tsx:410` (heading regex) and the spec's Behaviour 1. It also adds the round-1 report and the kaizen log. No new scope: no file round 1 did not read gains code. The spec amendment to Behaviour 1 gets one A row. No merge commit sits above the reviewed SHA.

0 use cases routed to /visual-validation in this round; the four routed in round 1 (D02, D04, D06, D10) stay routed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A13 | Behaviour 1 (amended in `bf2d99c15`) | "The tabs and the channel list take the width under the page header, up to the 960 px cap the gear page without a stage already uses." | apps/pragma/site/src/components/organisms/GearStageBoard.tsx:170; apps/pragma/site/src/routes/sessions/SessionGearPage.tsx:126 | Channels branch `: 'max-w-[960px]'`; non-staged gear page `<div className="flex max-w-[960px] flex-col gap-3 ...">` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D12 (blocking): no test pins the concert's name in the export heading | `bf2d99c15` apps/pragma/site/src/routes/sessions/SessionGearPage.test.tsx:410 `/^Channels · Concert · .+ · Punk Paradise\nLa piste 5 est HS\n\n3 · Micro voix \(Micro dynamique\)$/`. Probe re-run: `{ concert: props.back.label }` swapped for `{ concert: venueName }` at GearStageBoard.tsx:137 → `copies the channels as plain text, and says so` now fails (1 failed). File restored with `git checkout HEAD --`, `git status` clean | PASS |
| R02 | B07 (non-blocking): `@Feature setlists` on the shared hook | `bf2d99c15` apps/pragma/site/src/lib/copy-text.hook.ts:1 now opens with `import { useState } from 'react';`. The commit's reason "like the other shared hooks under lib/" checked: `navigation.hook.ts` and `session-label.hook.ts` carry no `@Feature`; only `setlist-sessions.hook.ts`, a setlist-only hook, carries `@Feature setlists`. `blueprint-indexing.ts --check` exits 0 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B17 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/lib/copy-text.hook.ts apps/pragma/site/src/routes/sessions/SessionGearPage.test.tsx` | no output, exit 0 | PASS |
| B18 | Blueprint marker and annotations | `pnpm exec tsx .claude/skills/blueprint/blueprint-indexing.ts --check` | "Annotations are complete; the index was refreshed." exit 0 | PASS |
| B19 | Names, constants, assertions, `any`, indexed access, `useEffect` | read the round-2 diff in full | the diff removes two lines from the hook and edits one regex literal; no name, constant, assertion, index access or effect added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C05 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 74aeb199973e1e24fce70918bffd5c8767b95fd0 --coverage --reporter=verbose` | 0; ran `src/routes/sessions/SessionGearPage.test.tsx` (21), `src/routes/setlists/SetlistOrderPage.test.tsx` (7), `src/App.test.tsx` (3), `src/lib/design-tokens.utils.test.ts` (21); coverage report empty (0/0) since no gated file changed | PASS |
| C06 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C07 | @borso-app/pragma | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file or its test in the round-2 diff | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D19 | B7: heading line is the word for channels and the concert's name (re-check of D12) | `it('copies the channels as plain text, and says so')` at apps/pragma/site/src/routes/sessions/SessionGearPage.test.tsx:400; assertion `/^Channels · Concert · .+ · Punk Paradise\n.../` (:410) fails when the heading carries the venue alone (probe in R01) | PASS |
| D20 | B1 amended: width up to the 960 px cap | layout at a width | routed to /visual-validation (same as D02) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E02 | none | Does the round-2 diff write to a database or keep shared state? | `git diff 74aeb1999..HEAD` touches no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and adds no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- The 960 px cap is now written into Behaviour 1 by the implementing session. The operator asked to see all the channels without the stage taking half the room. Is a cap that leaves space on the right of a wide desktop what he wants? This is a product call, not a defect; /visual-validation shows it.
- The heading regex still holds `.+` for the date part of the label. A heading built from a different label that still starts with `Concert · ` and ends with ` · Punk Paradise` would pass. No such source exists in `GearStageBoard` props today, so no failing case.
- Round-1 notes on the untested setlist "Copy order" path and on the missing `blueprint-subjects.json` entry for `copy-text.hook.ts` are unchanged by this commit.

## Verdict: PASS
