---
date: 2026-12-29
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#247'
fix-commits: [self]
eradication-kind: check
eradication-paths: [scripts/quality/dantotsu-ways.core.ts, scripts/quality/dantotsu-schema.core.ts, .claude/agents/dantotsu-reviewer.md]
time-to-detect: 56 days
tags: [dantotsu, kaizen, gates, process]
zone: .claude/skills/dantotsu/SKILL.md
weak-point: prose-stands-in-for-a-check
recurs: [the-silent-class-left-as-a-proposal]
---

# Dantotsus: 73 of the 159 written in December repeat an earlier one, instead of 0

## User impact

The operator pays for the same defect twice, and the record told him the first
one was closed.

| | Seen | Expected |
| --- | --- | --- |
| December entries naming an earlier one in `recurs:` | 73 of 159 (measured) | 0 |
| Returns whose earlier entry claimed level 1 or 2 | 74 of 92 (measured) | 0 |
| Returned within 30 days, entries before 29 November | level 2: 30 of 116. Level 5: 15 of 81 (measured) | a level that predicts a return |

The author writes `recurs:`, so a return can be missing from these counts.

## Causal chain

- The defect returns. ACTUAL 73 of 159, EXPECTED 0
  - The first mechanism accepts the second way. ACTUAL accepted, EXPECTED refused, on the five mechanisms run below
    - The entry calls itself level 2 all the same
      - The gate accepts the word. A level 1 entry holding « It holds one spelling and lets three others through. The class is open. » gave `[]`, EXPECTED a refusal
        - The mechanism was run on the reported defect alone, which it was written from
          - ❌ The mechanism was finished before the class was written down. In PR #478's sweep, « Hook fix proven end to end » at 09:10:33, the level rules read at 09:12:05, the level 1 entry written at 09:12:26. It returned four days later (transcript)

The line of defect, in `/dantotsu`:

```text
Ship the countermeasure and the eradication, and record them in the entry.
```

- Trigger: `scripts/quality/dantotsu-ways.core.test.ts`, *five mechanisms that claimed level 2 and let the defect return*.

## Root cause of occurrence

*Thought a mechanism that refuses the defect it was built from closes the
class, actually it closes the ways it was run on, and the method never asked to
list and run the others before building it.* (Method)

The first review of this tree corrected it. The returning way was already written
in 12 of the 50 earlier entries older than 29 November, under **Proposed**
or a wider fix, and those entries still claimed their level.

It accounts for 48 of the 92 returns, sorted by reading (inferred). The others
are defects the fix itself created (12), a cause too narrow (11), words alone
(9), a mechanism removed (2), and 10 that repeat nothing.
[`the-silent-class-left-as-a-proposal`](./the-silent-class-left-as-a-proposal.md)
had stated this belief three days earlier, and removed it for Tailwind alone.

## Detection failure causes

- **Gate:** it read the level as the author's word, and checked only that a path was not markdown.
- **Review:** the reviewer received the tree before any solution, so it never saw what the mechanism let through.
- **The return itself:** 71 of the 92 cite the earlier entry in the front matter and never in the text (measured). The gate asked which entry, not why it failed.
- **The record:** 246 entries carried the open part in a **Proposed** paragraph (measured), which nothing read.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours | 73 of 159 |
| Refuse a level 1 or 2 whose text admits a gap | ours | flags 164 of 348 entries, and misses 48 of the 114 that returned |
| List the ways first, run each, compute the level | [Project Zero](https://projectzero.google/2022/06/an-autopsy-on-zombie-in-wild-0-day.html), on a 2013 fix: « Patched all paths to trigger the vulnerability, not just the one in the proof-of-concept » | chosen. The five entries come out open instead of level 2 |
| One file per class, each return added to it | ours | not built. The returned way as a row of the earlier entry gives the same link |

Project Zero [counts the same thing](https://projectzero.google/2022/11/mind-the-gap.html)
elsewhere: about 50 % of the 0-days observed in the first half of 2022 were
variants of patched ones.

## Countermeasure

`/after-task-kaizen` and `/dantotsu` hand the causal tree to the
`dantotsu-reviewer` before any solution, and it returns the other ways the
belief can show. Asked blind on 12 past returns, an agent named the way that
came back in 7. That is an upper bound, because it could read today's code.

The edited reviewer then ran on the trees of six problems and returned 8 ways
for each. It ran 4 of them on the shell gate, and all 4 passed. Its eight for
this problem are in the table below.

## Eradication

The level is no longer typed. An entry holds one table, its mechanism is run on
each row, and one row that `passes` makes it open. An entry that says `recurs:`
is refused until the earlier one carries its way. A refused row falls when the
script or test that ran it is missing or empty, or when no test that runs there
holds the way as a text, in its title or in the table its titles come from. A
comment and a skipped test hold nothing. A row that passes also names what is
still there.

**Reference:** the commit adding this file.

```diff
-eradication-level: 2
+eradication-kind: check
```

```diff
-- The mechanism has been tried: plant the defect on a scratch copy, run the check, paste its refusal, revert.
-- Similar instances were searched for and listed, with the command that found them.
+- The table holds the reported defect, each way the reviewer returned and each instance a search found. […] One `passes` makes the entry open
```

The gate, on this entry with four of the ways planted in turn, its slug cut from each line:

```text
`eradication-level:` left the template; the kind is in `eradication-kind:`, each way held or let through is a row, and the level is computed from them
`## Eradication` runs its mechanism on 1 way(s) under `| Way | Run | Result |`; list the reported one and each the dantotsu-reviewer returned
the-silent-class-left-as-a-proposal let this way through and does not say so; add to its `## Eradication`, […] the row […]
"Five ways listed, three refused, and level 2 claimed" is refused by scripts/quality/dantotsu-ways.core.test.ts, which is missing or empty; run the way again
```

| Way | Run | Result |
| --- | --- | --- |
| A level typed by hand, beside a text that admits the gap | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this entry | refused |
| The gap told in a **What it lets through** paragraph | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this entry | refused |
| A table with the reported way alone | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this entry | refused |
| Five ways listed, three refused, and level 2 claimed | `scripts/quality/dantotsu-ways.core.test.ts` | refused |
| `CREATE TABLE IF NOT EXISTS`, in a-table-the-harness-never-dropped | `scripts/quality/dantotsu-ways.core.test.ts` | refused |
| `gap-1.125`, in a-tailwind-variant-that-compiled-to-nothing | `scripts/quality/dantotsu-ways.core.test.ts` | refused |
| A change made through Bash, in the-hook-that-watched-only-the-agents | `scripts/quality/dantotsu-ways.core.test.ts` | refused |
| `spawn_task`, in a-sweep-handed-off-after-a-merge-no-hook-saw | `scripts/quality/dantotsu-ways.core.test.ts` | refused |
| Shapes with no path, in the-logos-drawn-from-memory | `scripts/quality/dantotsu-ways.core.test.ts` | refused |
| A defect that returns, the earlier entry left as it was | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this entry | refused |
| `refused` beside a script that does not exist | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this entry | refused |
| The mechanism deleted later, or emptied with its path kept | `scripts/quality/check-dantotsu-front-matter.ts`, with the test of the rows above moved away, then emptied | refused |
| A way written only in a comment of the test file | `scripts/quality/dantotsu-ways.core.test.ts` | refused |
| A way whose test is skipped | `scripts/quality/dantotsu-ways.core.test.ts` | refused |
| A way that passes beside a script that was deleted | `scripts/quality/dantotsu-ways.core.test.ts`, found in the entry on the keyboard that shrank a screen | refused |
| An entry dated the day before the rule, to escape it | `scripts/quality/dantotsu-schema.core.test.ts`. The gate compares the entries with `origin/main` | refused |
| A test that carries the way and checks something else | `scripts/quality/dantotsu-ways.core.ts`, read. It reads the texts, not the assertions | passes |
| `refused` beside a script that exists and was never run | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this entry | passes |
| The mechanism still there, and nothing calls it | `scripts/quality/check-dantotsu-front-matter.ts`, with its line removed from `.husky/pre-commit` | passes |
| A fix that creates the next defect | `scripts/quality/check-dantotsu-front-matter.ts`, with « The new cache drops failed reads » added here | passes |
| A return declared `recurs: none` | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this entry | passes |
| The same belief outside the dantotsus, in a knowledge entry whose trigger holds one spelling | `scripts/quality/check-dantotsu-front-matter.ts`, with that entry planted in `docs/knowledge/` | passes |
| The gap told in a sentence with no label | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this entry | passes |
| A way the reviewer does not name | `dantotsu-reviewer`, blind on 12 returns, 5 missed | passes |
