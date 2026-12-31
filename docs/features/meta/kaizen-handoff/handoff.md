# Handoff: the kaizen of December, on another account

The session that wrote this goes on working after it, and stops wherever its tokens run out, without warning. Trust the commits of `claude/quirky-darwin-wbesov` over this page: read `git log` since the commit that added this file, then the *Progress* section below. A step with no line there is not done.

## Where the work is

- Everything is on the branch `claude/quirky-darwin-wbesov`, draft [pull request 633](https://github.com/hugoleborso/borso.fr/pull/633). Its body is out of date.
- The operator holds `kaizen-handoff.tar.gz`, given to him in the conversation, because this repository is public. Ask him to attach it. It holds `pieces/<slug>/kaizen.json` with its pictures, diffs and reviews, `worktrees/*.patch` (prototypes, each to apply on `6933f0245`), the frictions, and the two pages already shown.
- The artifacts, sessions and scheduled tasks of the first account are not visible from another one. Rebuild a page with `pnpm exec tsx scripts/kaizen/kaizen-page.ts build`.
- On Sunday 3 January at 10:00 Paris time, the first account starts the work « CSS only in atoms » in its own session. Do not do it here.

## What the operator settled

- The flow is: group the frictions, challenge the groups, analyse, challenge, implement, test, then he reads the page and challenges it. On his validation, schedule the check of each solution, and merge.
- A chain is causes, « because » true at each link, the root at the very bottom. The eradication treats the root and is radical. The rules are in `.claude/skills/dantotsu/stations.md`.
- One wrong fact, or one refused piece, never holds the others back.
- No agent and no workflow without his accord and its cost said first. One subject at a time.
- Nothing merges without his go. Never add the `kaizen` label to 633: it merges by itself.
- He validated the analysis of `pragma-tab-bar` on 31 December.

## What is left

1. **Pragma tab bar.** Bring `worktrees/wt-26.patch` onto the branch: `pinned`, `followPageSlide` and two oxlint rules, in the nine sites. The branch alone holds `bottom-0`, which leaves the bar at 603 px after a scroll of 79 px. Then run types, tests, mutation and `pnpm screens` on the sites it changes, and schedule its success check.
2. **A lighter kaizen workflow.** `.claude/workflows/kaizen.js` ran on every group at once, one worktree per agent, and up to three rounds each. It spent a day and the tokens for one accepted piece.
3. **The pieces.** All but `pragma-tab-bar` and `kaizen-page-unreadable` were written before the rule on causes. Test each « because » first, and rewrite the chain without an agent.
   - Chain accepted, solution refused: `worktree-starts-on-main`, `behaviours-no-test-holds`, `copied-files`, `lost-punch`, `withdrawal-time`, `sentry-issues-left-open`, `analysis-not-saved`, `database-after-deploy`, `skull-king-home`.
   - Chain refused: `limit-in-a-zod-schema`.
   - Not reviewed again: every other folder of `pieces/`.
4. **An open hole.** Nothing stops an agent from writing in a skill a rule drawn from one remark.
5. **Before the merge.** `history-and-types` is red at `scripts/pr/check-feature-records.ts` until both validations pass. Last Loop was not reviewed since `d5a0eb949`. The merge message carries `Fixes BORSOFR-S` and `Fixes BORSOFR-19`, S only once step 1 is in.

## Progress

- Step 1 is started and not on the branch, because the commit gates refuse it. The operator holds it as `pinned-in-progress.patch`, to apply on the commit that added this line. Defects known in it:
  - `tailwind-merge` does not know `pinned`, so the header of the vote page keeps `sticky` and `pinned` together, and `VotePage.test.tsx` is red. Teach it in `class-name.utils.ts` of Pragma and Talos.
  - Pragma reads `--visual-viewport-height`, which nothing declares there any more.
  - The gates `blueprint-index` and `dantotsu-front-matter` refuse it too, for a reason not read yet.
- The operator's answers of 31 December. Two agents per subject: one analyses, proposes, repairs once and implements, the other challenges and tests. After one repair, a disagreement left is written on the page. One page per subject, as soon as it is ready.
- All the pieces are to be finished, starting with `lost-punch`, `withdrawal-time`, `database-after-deploy`, `limit-in-a-zod-schema` and `analysis-not-saved`.
- Pull request 633 holds Pragma and the workflow, then waits for his validation before any merge. The later kaizens get their own.
