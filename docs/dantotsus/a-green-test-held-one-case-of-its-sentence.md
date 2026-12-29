---
date: 2026-12-29
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#562'
fix-commits: [self]
eradication-kind: knowledge
eradication-paths: [.claude/skills/specification/SKILL.md, .claude/skills/specification/template.md, .claude/agents/technical-validator.md, .claude/agents/visual-validator.md]
time-to-detect: hours
tags: [spec, validation, testing, agents, process]
zone: .claude/skills/specification/SKILL.md
weak-point: prose-stands-in-for-a-check
recurs: [the-edge-case-two-validators-graded-pass]
---

# First visual reviews: 32 findings sat under a sentence whose test was green, instead of 0

## User impact

The operator waits one more round for a feature whose tests all pass.

| | Seen | Expected |
| --- | --- | --- |
| December first visual reviews that failed | 68 of 86 (measured) | 0 |
| Findings in them | 377 (measured) | 0 |
| The app does not do what a sentence of the spec says | 67 (sorted by one reader) | 0 |
| Among them, the sentence has a green test on another situation | 32, in 22 reviews (sorted by one reader) | 0 |

These 32 are 8 % of the findings. Removing them would not bring the reviews back
to November's 12 failures in 37. Stricter rules on 17 and 24 December explain
most of that rise.

A runner of Last Loop who opens an over-long reset link reads « Ça n'a pas
marché. Réessaie. ». The spec promises to tell him to ask for a new link.

## Causal chain

- The runner is told to try again. ACTUAL « Réessaie », EXPECTED « ask for a new link »
  - The API answers `invalid-input`, EXPECTED `reset-link-expired`. Replayed, 24 letters give the second and 200 letters the first
    - ❌ `token: z.string().min(1).max(MAXIMUM_RESET_TOKEN_LENGTH)` in `auth.schema.ts` refuses the link before the reset code runs
      - The test sends one unknown link, is green, and the technical review passes the sentence on it (row D08)
        - The spec, as first committed, names a set, « a link that is unknown, already used or older than one hour », and not this member
          - The question step asked for such situations and wrote the answers under *Questions, Options and Decisions*, where neither the implementer nor the reviewer builds a test

- Trigger: open the reset page with a token of 200 letters on `864541b3b`.

## Root cause of occurrence

*Thought that one test of a sentence proves the sentence, actually the
situations it covers reach the user by different paths, each with its own
answer, and the work never lists them.* (Method)

Proof in the Mois des darons. With the old network setting put back, the 28
tests of `TasksPage.test.tsx` pass while « Ne pas proposer » pressed offline is
sent once the network returns (measured).

[`the-edge-case-two-validators-graded-pass`](./the-edge-case-two-validators-graded-pass.md)
met it in October. It made the reviewer split a line that makes two claims. A
sentence that makes one claim about many situations stayed one row.

## Detection failure causes

- **Types and mutation tests:** they start from the code, and the missing situation has no line there.
- **Technical review:** it quotes one covering test per row, and the row was the sentence.
- **`pnpm screens`:** it measures the layout, never whether an answer is true.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave the answers under *Questions* | ours | the question step names about 11 of the 32 (by reading), and they do not reach the tests |
| Refuse one test under a sentence holding « any », « each » or « no » | ours | flags 457 of 656 behaviours, and misses 3 of 12 known cases |
| Generated inputs | [fast-check](https://fast-check.dev/) 5.0.1 | finds the long link in 0 runs of 20 by default, and 20 of 20 once somebody asks for long strings |
| A gate asking one test per case | ours | carries a written case to its test on two features. A blind agent listed several hundred cases on eight specs, so authors would write few |
| Cases written under the sentence, read by both validators, no gate | [Example Mapping](https://cucumber.io/blog/bdd/example-mapping-introduction/) | chosen |

## Countermeasure

The question step of `/specification` writes an answer that settles a situation
as a `- Case:` line under its behaviour, and no longer under *Questions*. The
implementer seat now asks for a value the schema refuses, stored data that
cannot be read, the other order, and every other view or entry. Both validators
give each `- Case:` line its own row.

## Eradication

It holds by words only, and the class stays open. No tool reads a `- Case:` line,
and none can tell a sentence that covers a set from one that states a fact. A
situation nobody writes down still reaches the review.

A fresh agent read the eight specs below as first written. It named the
situation that later failed in 5 of them (one run, scored by the main session).
Its brief listed the kinds of state to think about, as the step now does. It did
not use the step itself.

**Reference:** the commit adding this file.

```diff
-  Decide what [...] already settles, and write it in *Questions, Options and Decisions*.
+  Write an answer that settles a situation as a `- Case:` line under its behaviour, which the implementer and both validators read, and any other in *Questions, Options and Decisions*.
```

| Way | Run | Result |
| --- | --- | --- |
| A value the schema refuses, the over-long reset link | `git grep -n 'Case:' -- scripts`, no tool reads the line. The blind agent named it | passes |
| Another failure than the one tested, Talos with a dropped connection | `git grep -n 'Case:' -- scripts`, same. The blind agent named it | passes |
| Another choice than the one tested, a promotion to the wrong piece in Borsouvertures | `git grep -n 'Case:' -- scripts`, same. The blind agent named it | passes |
| Every other view, the Aerial and Map backgrounds of Last Loop | `git grep -n 'Case:' -- scripts`, same. The blind agent named it | passes |
| Stored data that cannot be read, text that is not JSON in Talos | `git grep -n 'Case:' -- scripts`, same. The blind agent named it | passes |
| No network, « Ne pas proposer » in the Mois des darons | `git grep -n 'Case:' -- scripts`, same. The blind agent missed it | passes |
| Another person, a visitor on the first touch of Pragma | `git grep -n 'Case:' -- scripts`, same. The blind agent missed it | passes |
| The other order of two edition changes in Last Loop | `git grep -n 'Case:' -- scripts`, same. The blind agent missed it | passes |
