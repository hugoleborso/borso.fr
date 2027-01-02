---
date: 2027-01-02
introduced-at: conception
detected-at: review
severity: medium
related-pr: none (Last Loop's route dates from 5353b6de1, the one of Mois des darons from PR #568)
fix-commits: [self]
eradication-level: 2
eradication-paths: [lint-rules/edit-names-what-was-seen.js, .oxlintrc.json, apps/last-loop-lepin/api/src/punch/punch.repository.ts, apps/mois-des-darons/api/src/tasks/tasks.repository.ts]
time-to-detect: months
tags: [last-loop-lepin, mois-des-darons, skull-king, concurrency, oxlint, custom-rule]
zone: apps/last-loop-lepin/api/src/punch
recurs: none (PR #618 repaired this class in two applications and PR #635 in a third, and neither wrote an entry)
---

# Last Loop: a second correction of one finish time answered « saved » instead of « too late »

## User impact

Measured on a local Postgres, before the fix. Nobody reported it. Production holds 3 corrected finish times, and nothing stored says whether one erased another.

| Two people open the same value, then each changes it | Seen | Expected |
| --- | --- | --- |
| Last Loop, two organisers correct one finish time | 200, then 200. The first time is gone and its author is told nothing | 200, then 409, and the second organiser is told |
| Mois des darons, two admins pick another limit for one task | 200, then 200. `once`, then `weekly`, ends at `daily` | the same |
| Skull King, one phone corrects a bid and another the tricks | +60 stored instead of -10, until PR #635 | the same |

## Causal chain

- The second organiser reads their time saved, and the first time is gone
  - `markPunchCorrected` writes `where id = …`. ACTUAL 1 row written, EXPECTED 0
    - The request holds the new time alone. ACTUAL `{ finishedAt }`, EXPECTED `{ finishedAt, seen: { finishedAt } }` **← line of defect**
      - `correctPunchInputSchema` accepts it without what its author saw
- Trigger: the test « refuses the later of two corrections », run on the parent of this commit: `expected 200 to be 409`

Below the line:

- Why did the request hold the new time alone? The write names the row by its `id`, which was enough in May 2026, when one organiser was expected.
  - Why did it stay so after the rule of 2026-12-26? The rule came as text (`9fb29454d` changes three Markdown files). PR #618 then built the shared comparison, `seen-change.core.ts`, and there a request that says nothing of what was seen is accepted: `listConflictingFields(undefined, …)` answers « no conflict ».
    - So an edit that ignores the rule looks, to the code, like an edit with nothing to report. PR #618 missed the finish time, and the spec of PR #635 named the cards and not the bids, the tricks or the players.

## Root cause of occurrence

*Thought `where id = …` corrects the time the organiser was looking at, actually it replaces whatever is stored by then.* (Machine: the code takes silence for consent)

The belief is inferred from the code. The transcript of May 2026 was not read. Demonstration: the trigger above, in either order, keeps the second time and answers 200 twice.

## Detection failure causes

- **Typing:** `{ finishedAt }` is a valid correction. No type says that what was seen is missing.
- **Tests:** each route had a test with one author. A test with two has to be thought of route by route.
- **Code review:** it reads the diff. A route the change does not touch is never read, and the first review of PR #635 passed with the bids as a question in its notes.

## Options

Each one ran on four pairs of writes made over the same reading: one field in both orders, two different fields, and the same value twice.

| Option | Seen at | Result |
| --- | --- | --- |
| A version of the whole row | [`If-Match`, as MDN describes it](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match) | Refuses both orders of one field. Also refuses two different fields, and the same value twice, against the operator's first rule |
| The value of each field, compared field by field | [Kubernetes, Server-Side Apply](https://kubernetes.io/docs/reference/using-api/server-side-apply/) makes a conflict of « a different value » on one field, and lets two set the same one. Ours compares the value seen, where it compares an owner | Refuses both orders of one field, keeps two different fields, accepts the same value twice |
| A missing precondition is itself refused | [`428 Precondition Required`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/428) | What both routes do now: 400 without `seen`, in the schema tests |
| Leave it, the last write wins | both routes before this commit | Loses a change in both orders of one field |

## Countermeasure

Both routes ask for `seen`. One conditional write compares it, so no read stands between the check and the write. The site reads the value again after a refusal, shows it, and says what was refused.

```diff
-    .where(eq(loopPunchesTable.id, id));
+    .where(and(eq(loopPunchesTable.id, id),
+      inArray(loopPunchesTable.finishedAt, [seenFinishedAt, correction.finishedAt])))
+    .returning({ id: loopPunchesTable.id });
```

The field of Last Loop shows the stored time until someone types in it. What is typed keeps the time that was on screen when typing began, and a refusal drops it. Without that, the refused time stayed on screen and a second press would have overwritten a time its author still had not seen. The component test fails without it: `expected '06:41' to be '06:39'`.

The first version of this fix refused one person who changed a value twice in a row, because the second request still named the value of before the first. The code review found it. Both applications now cancel the reads under way and write the answer on the screen at once. Neither takes a second change until the first is saved, and both read that from the saves of the whole application: a panel closed and opened again forgot its own.

The assistant of Mois des darons had the same hole. `set_task_limit` now takes the limit `list_tasks` gave, where it could have read the stored one a moment before the write.

A tab open since before the deploy sends no `seen`. Its correction is refused until it reloads.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

`borso/edit-names-what-was-seen` opens the schema file of each `put` and `patch`, follows the schemas it is built on, and refuses a route that names nothing seen. A route one person alone writes carries its reason on the line.

Level 1 was looked at. A type could refuse the route only if each router were built by our own function in place of Hono's, in eight applications. That is a larger change than the defect, and draft #633 rewrites the same routers.

**Proof it can fail:** with the two old schemas put back:

```
punch.controller.ts:60:5: error borso(edit-names-what-was-seen): `correctPunchInputSchema` takes an edit and not what its author saw
votes.controller.ts:28:7: error borso(edit-names-what-was-seen): `taskLimitChangeSchema` takes an edit and not what its author saw
```

**What it lets through:** a `post` that edits, a `delete` over a change its author never saw, such as a finish time voided just after its correction, a schema where `seen` is optional, a schema that asks for `seen` while its service ignores it, and a value that takes its meaning from a field left out of `seen`, as the tricks of a made bid do. The standard now says the last one.

An optional `seen` is the widest of these holes. `git grep -n "seen: seenValuesSchema.optional()" -- apps/pragma/api/src` lists it. PR #618 chose it so that an assistant that says nothing seen still gets through, and a test pins that choice. The site of Pragma always sends it. Making it mandatory in `seen-change.core.ts` would be level 1 for every route that calls it. It reverses that choice and touches the files draft #633 rewrites, so it waits for that merge and for the operator.

**Similar instances:** the rule ran on every controller of the repository. It named these two and 21 more. Each of the 21 was read: one writer alone, a switch whose new value says the old one, or a move the server compares with the stored state.
