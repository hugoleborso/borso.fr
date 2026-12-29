---
date: 2026-12-27
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#478'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/quality/test-titles.ts, scripts/gates/vocabulary-paths.gate.ts, scripts/gates/vocabulary-paths.gate.test.ts]
time-to-detect: weeks
tags: [gates, invariants, testing, review, pragma]
zone: scripts/gates/vocabulary-paths.gate.ts
recurs: none (the earlier entries on Held by lines are about a test that is gone, not one the gate cannot read)
---

# The test a Held by line could not name

## User impact

A band member saw nothing. The next maintainer of pragma reads, under the rule on a change sent again, a test that stays green when a song stops following the rule.

| Moment, 27 December | Seen | Expected |
| --- | --- | --- |
| 02:14, third review | the test named under the rule stays green when a change sent again names the row seen at save time | red |
| 02:15, the line is pointed at the task test | green again when songs lose `seeNow`, found at 02:21 | red |
| 02:43, the body of PR #609 | « Two test-naming remarks of the last review are left as they are » | no known remark shipped |

The two reviews measured both by breaking the rule in the code (technical reports 0206 and 0240, row B03).

## Causal chain

- PR #609 shipped a `Held by` line whose test does not hold its rule.
  - Why? The session pointed the line at the task test after the third review, and the fourth found that test misses songs.
    - Why not at the test that catches it? That test is `'%s sent again names as seen what the phone holds then'`, which runs for every request, and the gate refuses a line that names it.

      ```
      apps/pragma/api/src/songs/INVARIANTS.md holds an invariant with a test
      site/src/lib/queries/change-requests.queries.test.tsx does not have:
      %s sent again names as seen what the phone holds then
      ```

      This is the gate before this sweep, run on the corrected line.

      - The test is declared as `it.each(Object.entries(SEEN_NOW))(`. The gate read a title after a table only when the table was a bare name or ended with `]`.

        ```awk
        (it|test)\.each\([A-Za-z0-9_.$]+\)   # ❌ CASES, never Object.entries(CASES)
        ```

  - An agent had met the same wall at 21:43, on `it.skipIf(…)(` and `it.each(CASES.flatMap(…))(`, and named another test.

That the session chose the task test because of the refusal is inferred. The transcript shows the edit at 02:15:33 and no attempt at the other title.

## Root cause of occurrence

*Thought a table of cases is a name or a literal, actually it is any expression.* (Method)

`apps/pragma/site/src/lib/queries/change-requests.queries.test.tsx` declares its test as `it.each(Object.entries(SEEN_NOW))(`, and Vitest runs it, once per request. The reader was written in PR #478 from the tests it had before it, all of them a name or a literal.

## Detection failure causes

- **The gate itself:** it answers « a test … does not have », the same words as for a test that is gone. Nothing says the title exists and was not read.
- **The gate's tests:** three tables, a literal, a name and a literal `as const`.
- **Review:** it found the weak line twice, by breaking the rule, and filed it as non-blocking.
- **Ship:** the body listed both remarks, and the body check reads a budget, not a known defect.

## Countermeasure

The rule under Song names the test that fails when songs lose `seeNow`, and the rule the task test holds is written in `tasks/INVARIANTS.md`. Both reviews had measured which test fails for which break. The group of bar tests left under a wrong name is renamed.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file, and the three after it on the same pull request.

```diff
-    ' <(if [ "${#cited_paths[@]}" -gt 0 ]; then read_test_titles "${cited_paths[@]}"; fi) …
+    ' <(if [ "${#cited_paths[@]}" -gt 0 ]; then node "$TITLE_READER" "${cited_paths[@]}"; fi) …
```

The awk reader is gone. `scripts/quality/test-titles.ts` parses each cited file with `oxc-parser`, which the repository already installs, and prints the first argument of each call that opens a test. A call opens a test when what it calls is `it` or `test`, with any chain of their modifiers and of their `each`, `skipIf`, `runIf` or `for` calls, such as `it.skipIf(…).each(…)`.

Three patterns were tried first, and the review of this sweep refused each on another shape. One read up to the last `)(` before a semicolon and took a text of the test's body. The next stopped at a brace and lost every table that holds one. The third took the first `)(` and ran past a title that is not a quoted text. All three rested on one premise, that a pattern can say where a table of cases ends. A table is any expression, so only a parser closes it.

**Proof it can fail:** the gate before this sweep refuses the corrected line, as quoted above. Its test now holds a title under `skipIf`, under a computed, a typed and a braced table, after a title that is computed, and refuses every text taken from a body or from a table. Over the tracked test files (`git ls-files '*.test.ts' '*.test.tsx'`) the parser reads 21,554 titles, against 21,546 for the reader of `main`. It gains 25 and loses 17: five titles of a `describe.each`, two titles it now prints as Vitest prints them, where `main` printed `\u00a0` or stopped at an escaped quote, and ten texts of the gate's own test that are no test.

**What stays possible:** a `Held by` line can still name a test that exists and does not fail when the rule is false. Only breaking the rule shows it, which the review does and `a-held-by-test-can-pass-for-a-reason-its-rule-never-names` says.

**Similar instances:** `bash scripts/gates/vocabulary-paths.gate.ts` passes on every application, so no other line names a title the reader misses. `grep -rnE "(it|test)\.each\((Object|[A-Z_]+\.)" apps` lists the computed tables whose tests could not be named before. No test of an application uses `skipIf` today.
