---
date: 2026-12-10
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#478'
fix-commits: none (proposal under review)
eradication-level: 5
eradication-paths: []
time-to-detect: 25 days
tags: [documentation, agents, spec, process, meta]
zone: docs/standards/01-naming.md
recurs: none (a-voided-punch-still-held-its-loop is a rule the code contradicted; here every rule may be true and tested and still not belong in the file)
---

# Files named invariants that never said what one is

Status: a proposal. The operator has not chosen which rules the file keeps, so nothing here ships until he does.

## User impact

The operator asked for the `INVARIANTS.md` files to be cleaned, after another team said theirs had filled with lines the code and the tests already said. PR #478 rewrote every rule in plain words and gave each one test. Then the operator asked for four simple examples, and read them.

| | Seen | Expected |
| --- | --- | --- |
| The four examples, 14:27 | "Tonight's concert stays open to sign-ups all evening" and "A guest creates a Skull King game without any account" beside two rules that every write path must hold | Rules that stay true whatever path writes the data |
| The operator's question, 14:29 | "Pourquoi c'est des invariants ? C'est une seule fois dans toute l'app non ?" | A file whose name says what goes in it |
| Six agents, from 14:23 | 356 rules brought back with a test each, in six worktrees, none merged (measured, the agents' reports) | Work started after the word was defined |

## Causal chain

- The operator saw one-route behaviours listed as invariants, and the PR merged without the 356 rules the agents restored.
  - Each file held every tested rule about a term, whether one route or every write path must keep it.
    - The ADR that created the files defines their content as "the product rules the term holds (for example, one address may register ten clients an hour), and the tests that hold each rule" (`docs/adr/2026-11-15T0628-glossary-and-invariants-are-two-files.md:14`).
      - `docs/standards/01-naming.md` says an invariant "says what the application guarantees and, when that is not obvious, why". Neither text says which guarantees belong.
  - PR #478's spec rewrote the form of every rule, and its gate checks the form: a plain sentence, at most 200 characters, one `Held by` line.
    - The spec's *Goal* took the file's name as given and never defined the word.
  - When the operator chose to bring back about 90 dropped rules (option B), the session sent six agents before anyone tested what belonged.
    - The agents found 356 true claims. The session then saw that many were one-route behaviours, and stopped before merging them.

## Root cause of occurrence

*Thought an invariant is any rule a term holds that a test can check. Actually an invariant is a rule about the data that every write path must keep, so a new route, an assistant tool or a script can break it without touching existing code. A rule that one route computes is described by its test already.*

The session's own answer at 14:29 states the strict sense: "Un invariant est vrai pour les données à tout moment, quel que soit le chemin qui écrit." Its first examples of the day, at 10:22, already sorted rules by that sense ("Un « jamais » que le code ne peut pas montrer", "Une règle de concurrence", "Une règle qui traverse plusieurs dossiers"), and the spec, committed with the gate at 10:39, did not carry it.

## Detection failure causes

- **Typing, linter:** prose.
- **The gate:** `scripts/gates/vocabulary-paths.gate.ts` checks the form of a rule and that its test exists. Whether a rule belongs is a judgement on its meaning.
- **Review:** four technical validation rounds read the spec, and the spec never asked the question. The `reviewer` lines of `01-naming.md` check that a rule is true and that its test asserts it, not that it belongs.
- **The operator:** caught it on the first examples he read in his own words.

## Countermeasure

Proposed, two options:

| Option | What the operator sees day to day | Cost |
| --- | --- | --- |
| A. Keep only the rules a new write path could break (recommended) | An `INVARIANTS.md` lists a few rules per folder, such as "one mailbox signs up once per concert". "Tonight's concert stays open all evening" lives only in its test | A new PR sorts the 356 restored rules and the 1,019 on `main` by the test below, and drops the rest |
| B. Keep every tested rule, as `main` does today | The files stay as #478 left them, and the 356 rules come back | One PR merges the six worktrees |

The admission test for A: "If someone adds tomorrow a new way to write this data, can they break this rule without touching the existing code?" Yes keeps the rule. No leaves it to its test.

## Eradication

Proposed, once the operator picks:

- **A:** a `## Invariant` term in `docs/VOCABULARY.md`, with the admission test above as its definition and `Lives in: docs/standards/01-naming.md`. `01-naming.md` replaces "says what the application guarantees" with that test, and its `reviewer` line checks each rule against it. A term every agent reads before naming anything is where the definition stops being implied. Level 5, because a meaning is not something a gate can read.
- **B:** `docs/VOCABULARY.md` defines the word as it is used, "a rule a term holds, with the test that holds it", so the file's name stops promising more.

Either way, `docs/features/meta/plain-invariants/spec/spec.md` Behaviour 6 still says the dropped claims "come back", which the merge did not do. The PR that carries the choice rewrites it.

**Similar instances:** `grep -n -i '^## Invariant' docs/VOCABULARY.md apps/*/VOCABULARY.md` prints nothing, so no glossary defines the word.
