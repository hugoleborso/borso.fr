---
name: route
description: Size a task before starting it and pick one of four tiers, from direct edit to fanned-out workflow, then write the task list of that tier. Use at the start of any request that is not obviously one file, on "/route", "how should we do this", "is this a big one", or before reaching for a spec.
allowed-tools: Bash(ls ${CLAUDE_PROJECT_DIR}/.claude/workflows)
---

# Route

Pick the tier on evidence, before the work starts. `scripts/hooks/checks/agent-after-route.core.ts` refuses an edit under `apps/` until this skill has run.

## Size it first

Answer all six by looking.

| Axis | Question | How to answer it |
| --- | --- | --- |
| Blast radius | How many files, layers and applications? | `rg` for the symbol, list the folder |
| Decisions | Is anything open about what to build? | Two defensible answers and the user has not picked |
| Precedent | Does a blueprint cover every layer this touches? | `scripts/blueprint.sh list`, then `show <layer>` |
| Reversibility | Does it touch a schema, a shared construct, a secret, prod infrastructure? | A migration, `infra/shared/`, or an ADR trigger of Tier 2 |
| Proof | What would convince you it works? | A unit test, a browser pass, a device pass, or nothing available |
| Neighbours | Does another branch rewrite these files? | `git diff --stat origin/main...origin/<branch> -- apps/<app>` per branch of the last two days. The spec names it, so the plan gets a slice joining them |

## The tiers

The skills each tier chains, and their order, are in CLAUDE.md's *Feature flow*. A tier adds what follows.

**Tier 0, do it.** One or two files, no open decision, a blueprint exists, and a test can prove it. No spec, no plan, no task list. A change under `apps/<app>/api/` or `apps/<app>/site/` is Tier 1 at least, whatever its size, because `scripts/pr/check-feature-records.ts` refuses its pull request without a spec and the validation reports that read it.

Tiers 0 and 1 have no spec walk, so ask what is open, then the go of `/specification`'s last step, before the first change, with the success figure at Tier 1. A message that already orders the change into production is the go.

**Tier 1, chained.** Several files inside one application, no open product decision, precedent exists. Task list:

1. Write `docs/features/<app>/<slug>/spec/spec.md` by hand, before the code: who it is for, each behaviour with its evidence, the *Success* table of `/specification`'s template, what is out of scope. A spec written after the code describes the code.
2. Read `docs/standards/README.md`, then the standards of the layers you touch.
3. Implement by walking the spec's *Behaviours* in place of a plan, with one test per behaviour that fails when the behaviour is false. A brief that hands this step to an agent names the spec path and restates no behaviour (`scripts/hooks/checks/spec-brief-runs-a-skill.core.ts`).
4. Run the affected tests with `pnpm --filter <app> run test:core --changed <base> --coverage`. CI runs the whole suites. After each part, run `scripts/wiring-survivors.sh <commit it started from>` in the background, and test the lines it names.
5. Validate and open the pull request as this tier's chain says.

**Tier 2, specified.** New user-visible behaviour, a change crossing back end and front end, or any open decision. The spec walk is the stage that needs the human, so never skip to the plan. Write an ADR with `scripts/adr.sh new <slug>`, once the go ratified it, for each decision matching a trigger: a new third-party dependency, a new secret, a schema column driven by an external service, a cross-cutting structural choice.

**Tier 3, fanned out.** The same change repeated across applications, a migration, an audit, or anything where coverage matters more than depth. Use a Workflow: one agent per application or per dimension, in parallel, a barrier only where a later stage needs every earlier result at once, and an adversarial pass on what the agents claim to have found. Each agent owns a disjoint list of files. The workflows saved in this repository:

!`ls ${CLAUDE_PROJECT_DIR}/.claude/workflows`

## Escalate when you find out you were wrong

Each signal means stop and route again.

- A fourth file you did not predict: Tier 0 becomes Tier 1.
- Code you cannot write without a decision the user has not made: before the go, any tier becomes Tier 2. After it, decide and write it under *Decided after the go*.
- The same edit needed in another application: Tier 3.
- A gate failing for a reason unrelated to your change: its own task in the list, sized at its own tier. Folding it into the current task hides it.
- A Tier 2 whose spec resolves to "add the field and render it" is a Tier 1. Drop the rest.

A feature is one branch and one pull request at every tier. Slices are commits on that branch. The operator rejected the stacked pull requests of PR #216.

## Write the task list

Create the tasks of the tier before starting, and say which tier and why in one sentence.
