---
name: technical-conception
description: Translate a finished feature `spec.md` into a `plan.md` that maps every spec decision to where it lands in code, names every risk with its detection, and lists the pre-flight gates. Use on "/technical-conception", "write the plan", "spec is done, plan it". Skip when there is no `spec.md`, when it still carries a `> ⚠️ Missing <perspective>` flag, or when the work is a one-line fix or a dependency bump.
---

# Technical-conception skill

The plan is **not a description of what to build**. The spec already does that. The plan is the *engineering* counterpart of the spec: it makes implementation choices explicit and traceable, so that when a defect ships, a Dantotsu can ask "did the plan name this risk and we missed it, did the plan miss it entirely, or did the bug come from outside the plan?" Without the plan, every defect is a fresh surprise.

The canonical standard this skill enforces lives at [`standard.md`](./standard.md). When the standard and this SKILL.md disagree, the standard wins.

## How this phase works

A plan is **a writing task**, unlike the spec which is a conversation. The decisions have already been made (in the spec); the plan's job is to *project* them onto the codebase.

Ask the user nothing the spec already settled. Ask only when a spec decision turns out ambiguous once projected onto the code, which means the spec is incomplete, or when a code-level choice has several sensible paths the spec is silent on. Bundle those questions in one `AskUserQuestion`.

The plan can be ~one screen of dense table per concern. Brevity is a feature: a plan that gets long stops being read.

## Composing with technical sub-skills

When a skill under `.claude/skills/` covers a surface the plan touches, invoke it with the `Skill` tool for its slice of the plan, because its author knows things you do not. Write the slice yourself otherwise, and name the surface under *Missing technical skills*.

## Deliverable

A single markdown file at `docs/features/<app>/<slug>/plan/plan.md`. Replaces the file if it exists — the plan is the latest snapshot, not an append-only log.

Copy [`template.md`](./template.md), whose sections [`standard.md`](./standard.md) explains, and walk the standard's *Operating mode*.

For tone and depth, mirror the worked example at [`../../../docs/features/borso-fr/mondrian-atelier/plan/plan.md`](../../../docs/features/borso-fr/mondrian-atelier/plan/plan.md). Do not copy its pre-flight gates. Older plans list `pnpm install`, eslint, knip, typecheck and generator `--check` runs that the hooks and CI already run.

## Failure modes to avoid

The standard's *Common mistakes* lists them. One more is specific to this repository:

- **Planning a feature without a test runner.** When the touched workspace has no Vitest wired up and the plan introduces pure helpers, the runner setup is one of the plan's rows, because a missing runner is a missing gate.

## Verdict when piloted by `/feature-pipeline`

When `docs/features/<app>/<slug>/runs/<run-id>/state.json` exists and contains `"pilotedByTechLead": true`, emit a verdict at `runs/<run-id>/agents/technical-conception-<step>.md` per [`/feature-pipeline`'s *Verdict front matter*](../../commands/feature-pipeline.md#verdict-front-matter) with `status: done`, `next: { kind: validate }`, and stop. The workflow starts the implementation itself.
