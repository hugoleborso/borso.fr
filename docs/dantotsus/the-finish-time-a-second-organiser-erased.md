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

- Why did the schema ask for nothing more? It is from May 2026, and the rule on two changes is from 2026-12-26.
  - Why did the rule not reach it? PR #618 applied the rule to Pragma and Last Loop, from a list of edits each found by reading. The finish time was not in the list, and its spec does not say so.
    - Why did nothing show the gap? No tool can list the edits that do not say what their author saw. The same holds for the spec of PR #635, which named the cards and not the bids, the tricks or the players.

## Root cause of occurrence

*Thought a rule applied to the edits someone lists is applied, actually an edit nobody lists compiles, passes its tests and answers 200.* (Machine)

Demonstration: put back either old schema. Every test but the new ones passes, and only the lint names the route.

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
| Leave it, the last write wins | both routes before this commit | Loses a change in both orders of one field |

## Countermeasure

Both routes ask for `seen`. One conditional write compares it, so no read stands between the check and the write. The site reads the value again after a refusal, shows it, and says what was refused.

```diff
-    .where(eq(loopPunchesTable.id, id));
+    .where(and(eq(loopPunchesTable.id, id),
+      inArray(loopPunchesTable.finishedAt, [seenFinishedAt, correction.finishedAt])))
+    .returning({ id: loopPunchesTable.id });
```

The field of Last Loop is keyed by the stored time. Without that key it kept the refused time on screen, and a second press would have overwritten a time its author still had not seen. The component test fails without it: `expected '06:41' to be '06:39'`.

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

**What it lets through:** a `post` that edits, a schema that asks for `seen` while its service ignores it, and a value that takes its meaning from a field left out of `seen`, as the tricks of a made bid do. The standard now says the last one.

**Similar instances:** the rule ran on every controller of the repository. It named these two and 21 more. Each of the 21 was read: one writer alone, a switch whose new value says the old one, or a move the server compares with the stored state.
