---
name: specification
description: Draft a feature specification that surfaces misalignments, confronts perspectives, and reveals inconsistencies before any code is written. Use when the user says they want to "spec", "write a spec", "kick off a feature", "discovery", "design a feature", or otherwise signals they are starting non-trivial work that has not yet been broken down. Skip for trivial bug fixes, isolated refactors, or work the user has already scoped.
---

# Specification skill

Goal: when the operator leaves this phase, nothing is left to ask him until production.

Read [`standard.md`](./standard.md) before drafting. It wins over this file. For tone, mirror [`worked-example.md`](./worked-example.md).

## How this phase works

A spec is **a conversation, not a writing task**. Ask one closed question at a time with `AskUserQuestion`, and write each answer in the draft before the next. When he says he is available to talk, ask open questions in the chat, one theme at a time.

1. **Copy [`template.md`](./template.md)** to `docs/features/<app>/<slug>/spec/spec.md`. `<app>` is the slug under `apps/`, or `infra`. The slug names the user-visible outcome. Every section stays, filled or its gap justified inline.
2. **Confront the five perspectives** before drafting anything else, ticking each box of *Perspectives confronted* only once the user has answered a question from it.
3. **Walk the 13 steps of the standard's *Operating mode*, in order.** At step 7, ask the operator both *Records* questions for every new record whose shape the feature chooses (its own record or part of another one, and which screens create it), and write his dated answers. Never infer either from the existing schema. `scripts/gates/spec-records.gate.ts` refuses a `CREATE TABLE` without its row. A table a library dictates answers `library: <package>` and is not asked.
4. **Do step 12 explicitly.** Call out every problem/solution misalignment to him.
5. **Empty the question list.** Dispatch one `Explore` agent on the committed spec with this brief: "Run the *Empty the question list* step of /specification on `<spec path>`. You will build, check and ship this feature with nobody to ask. Return every question you would have, from four seats." The seats:
   - **Implementer.** Each behaviour two people would code differently, and each sentence that leans on what the code does today, checked in the code. Each situation a sentence covers unnamed: a value the schema refuses, stored data that cannot be read, the other order, every other view or entry.
   - **Visual validator.** Each changed screen in each state: empty, one item, the longest text the schema accepts, loading, refused, no network, not connected, signed in as another member, phone sideways, smallest phone. Each choice of look, made on a mockup. What moves alone, he sees move there.
   - **Reviewer.** Each ADR trigger, each new table or column, each record two members can change at once, each unmerged branch that rewrites the same files.
   - **Production.** Each secret, console, IAM right, vendor quota, dispatch and existing row the release needs.

   Settle what a command or a prototype can answer. Decide what a standard, a mockup, an existing screen or an earlier answer of his already settles. Ask the operator the rest, one at a time. Write an answer that settles a situation as a `- Case:` line under its behaviour, which the implementer and both validators read, and any other in *Questions, Options and Decisions*. Run the agent again on the amended spec until none of its questions needs him.
6. **Get every need now.** Fill *Needs from the operator*. A step an agent has any path to is never a need. Call `request_credential` for a key, and give him the exact steps for a console. Each row is closed by a command that proves it, run in this session. A need that waits holds the go.
7. **Prove the success figure.** Fill *Success*, whose threshold and delay he chooses, and run its query once on production. What it prints is the baseline.
8. **Show him the spec page**, built as [`page.md`](./page.md) says, and take his corrections into the spec and the page.
9. **Ask for the go, last, in the chat.** « Go ? Je construis, je merge la pull request, je déploie <apps> en production, je lance le kaizen dans une autre session et je programme la vérification du succès <n> jours après, sans te reparler. » Copy his answer and its date under *Go*. It ratifies the page's library choices, so write the ADR of each *Architectural choices* row.

A perspective never challenged leaves `> ⚠️ Missing <perspective> discussion` at the top of the spec.

Push back on the standard's common mistakes. Split a manual assertion into a unit test or a row the visual validator walks.

The spec is done when no `> ⚠️ Missing` flag remains, every perspective box is ticked, the last question pass needs nothing from the operator, every need is proven, *Success* holds its baseline and *Go* his dated answer.
