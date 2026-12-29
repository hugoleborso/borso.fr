---
date: 2026-12-20
introduced-at: conception
detected-at: review
severity: low
related-pr: '#334'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/gates/spec-records.gate.ts, .claude/skills/specification/SKILL.md]
time-to-detect: months
tags: [meta, process, skills, operator]
zone: scripts/gates/spec-records.gate.ts
recurs: none (the-operator-redrew-the-feature-on-the-preview is the defect this gate prevents; this is its gate asking too much)
---

# The records question asked of a library table

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Spec of PR #532, 2026-12-19 12:32 | the operator asked both *Records* questions for each of nine Better Auth tables, and answered "no need to ask me this kind of question, move on" | no question on a table whose shape Better Auth dictates |
| 17:02 the same day | asked how two last-loop-lepin accounts sharing an email resolve, he answered "we already decided that" | the rule read from the code, whose Google sign-in already takes the email |

Measured: the friction log line of 12:32 and the operator messages read from
the shipping session's transcript.

## Causal chain

- The operator was asked nine questions he called noise.
  - Why? `/specification` step 3 says to ask both *Records* questions "for every new record".
    - Why every one? `scripts/gates/spec-records.gate.ts` refuses a spec whose Records row for any created table lacks a dated answer.
      ```bash
      if [ "$cells" -lt 4 ] || ! grep -qE "$DATE_PATTERN" <<<"$answer"; then # ❌ only an operator's date passes
      ```
      - Why did the date mean the operator? The gate was written after `the-operator-redrew-the-feature-on-the-preview`, where a record the feature chose was shaped by the nearest table. A library's table was not in view.

## Root cause of occurrence

*Thought every table a feature creates is a record the feature shapes,
actually a library such as Better Auth dictates its tables' shape, and the
operator has no choice to make there.*

The gate's own header: "the date is the part a script can hold: it says the
answer was asked, not assumed." It holds asking, whatever the answer can
change.

## Detection failure causes

- **The gate:** it cannot tell a library's table from a domain one, and its only accepted proof was a date.
- **Review of the spec:** the operator caught it, by answering.

## Countermeasure

A Records row whose last cell reads `library: <package>` passes the gate, and
`/specification` asks only for records whose shape the feature chooses.
Verified on a probe spec: `library: better-auth` and a dated answer pass, an
empty `library:` and an undated answer are refused (exit 0, 0, 1, 1).

## Eradication

**Type:** DevX check (level 2). The gate no longer forces the question on a
library table, and still refuses an unanswered domain record.

**Reference:** the commit adding this file.

```diff
-    if [ "$cells" -lt 4 ] || ! grep -qE "$DATE_PATTERN" <<<"$answer"; then
+    if [ "$cells" -lt 4 ] || ! grep -qE "$DATE_PATTERN|^[[:space:]]*library: [^[:space:]]" <<<"$answer"; then
```

**Proof it can fail:** the probe above refused `library:` with no package and
`we think so`, with exit 1 each.

**Similar instances:** the 17:02 question is the same class, a question whose
answer an existing artifact held, here the last-loop-lepin Google sign-in.
No gate forced that one. `grep -rn "DATE_PATTERN" scripts/*.sh` prints only
this gate.
