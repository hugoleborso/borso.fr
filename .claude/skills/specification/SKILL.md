---
name: specification
description: Draft a feature specification that surfaces misalignments, confronts perspectives, and reveals inconsistencies before any code is written. Use when the user says they want to "spec", "write a spec", "kick off a feature", "discovery", "design a feature", or otherwise signals they are starting non-trivial work that has not yet been broken down. Skip for trivial bug fixes, isolated refactors, or work the user has already scoped.
---

# Specification skill

Goal: when the operator leaves this phase, nothing is left to ask him until the feature is in production. The spec is where misalignments surface, not a description of what to build.

Read [`standard.md`](./standard.md) before drafting. When it and this file disagree, the standard wins. For tone, mirror [`worked-example.md`](./worked-example.md).

## How this phase works

A spec is **a conversation, not a writing task**. Drive it with `AskUserQuestion`, one focused question at a time, with concrete options where helpful, capturing each answer in the draft before the next question. If you are tempted to guess, ask instead.

1. **Copy [`template.md`](./template.md)** to `docs/features/<app>/<slug>/spec/spec.md`. `<app>` is the workspace slug under `apps/`, or `infra` for a feature touching only `infra/`. The slug names the user-visible outcome, not the mechanism. Supporting material (mockups, BPMN exports, design bundles) goes next to `spec.md` in `spec/`. Every section of the template stays. An empty one is a smell, so fill it or justify the gap inline.
2. **Confront the five perspectives** before drafting anything else, ticking each box of *Perspectives confronted* only once the user has answered a question from it. One human wears several hats here, so switch hats out loud.
3. **Walk the 13 steps of the standard's *Operating mode*, in order.** At step 7, ask the operator both *Records* questions for every new record whose shape the feature chooses (its own record or part of another one, and which screens create it), and write his dated answers. Never infer either from the existing schema: a record shaped by the nearest table gets redrawn on the preview, and `scripts/check-spec-records.sh` refuses a `CREATE TABLE` without its row. A table a library dictates answers `library: <package>` and is not asked.
4. **Do step 12 explicitly.** Re-read the whole spec with the user and call out every problem/solution misalignment.
5. **Empty the question list.** Dispatch one `Explore` agent on the committed spec with this brief: "Run the *Empty the question list* step of /specification on `<spec path>`. You will build, check and ship this feature with nobody to ask. Return every question you would have, from four seats." The seats:
   - **Implementer.** Each behaviour two people would code differently, and each sentence that leans on what the code does today, checked in the code.
   - **Visual validator.** Each changed screen in each state: empty, one item, the longest text the schema accepts, loading, refused, no network, not connected, signed in as another member, phone sideways.
   - **Reviewer.** Each ADR trigger, each new table or column, each unmerged branch that rewrites the same files.
   - **Production.** Each secret, console, IAM right, vendor quota, dispatch and existing row the release needs.

   Settle what a command or a prototype can answer. Decide what a standard, a mockup or the existing screens already answer, and write it in *Questions, Options and Decisions*. Ask the operator the rest, in one batch. Run the agent again on the amended spec until none of its questions needs him.
6. **Get every need now.** Fill *Needs from the operator*. Do yourself what this session's rights allow, call `request_credential` for a key, and give him the exact steps for a console. Each row is closed by a command that proves it, run in this session. A need that waits holds the go.
7. **Ask for the go, last.** One question, naming the applications: « Go ? Je construis, je merge la pull request, je déploie <apps> en production, je lance le kaizen dans une autre session et j'archive celle-ci, sans te reparler. » Copy his answer and its date under *Go*.
8. **Keep it short.** Past about two pages of prose, nobody can iterate on it.

A perspective that was never challenged leaves `> ⚠️ Missing <perspective> discussion` at the top of the spec, and a flagged spec is not ready for implementation.

Push back in real time on the standard's common mistakes, and on one more:

- **"I'll click around to check it."** The spec is approved when the two validators can clear it with no human clicking through anything. Split a manual assertion into a unit test or a row the visual validator walks. A manual check survives only as a post-deploy smoke check.

The spec is done when no `> ⚠️ Missing` flag remains, every perspective box is ticked, the last question pass needs nothing from the operator, every need is proven and *Go* holds his dated answer.
