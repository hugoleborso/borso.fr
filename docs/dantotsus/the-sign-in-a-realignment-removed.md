---
date: 2026-12-15
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#493, #505'
fix-commits: [d4e5fea9c]
eradication-level: 5
eradication-paths: [.claude/skills/specification/standard.md]
time-to-detect: days
tags: [meta, process, last-loop-lepin]
zone: .claude/skills/specification
recurs: [the-question-that-left-out-the-cost-he-cared-about]
---

# The sign-in a realignment removed

## User impact

Three days after the spec, the operator found that the account screen
offered only Google, and said it twice (measured, transcript of
`session_01K69KnEZRvuALJt7FLn1re6`).

| Moment | Seen | Expected |
| --- | --- | --- |
| 2026-12-15 13:12 UTC | « on a dit qu'on pouvait se connecter autrement qu'avec google, ça a disparu ? » | Another way to sign in, as the approved canvas showed |
| 13:27 UTC | « on garde Google comme seule méthode de connexion ? => NON j'ai dit NON » | The session never asks a question he already answered |
| 18:34 UTC | « je pensais qu'on n'avait pas besoin […] d'autoriser cette URL pour la preview et que ça passait par la prod » | Preview sign-in through prod, the design discussed at 09:55 UTC |

## Causal chain

- The account screen shipped with Google only.
  - The canvas was realigned on the spec's decisions after one question.
    - The question at 2026-12-11 17:31 UTC listed six screens that diverge:
      Paiement, Mon compte, Admin config, the PIN screen and the relay
      screens. « Créer un compte » was not in the list.
    - The spec then recorded « Créer un compte keeps only the Google button »
      under « Canvas realigned on these decisions », with the operator's go.
  - The operator's go covered the six screens he read, not the seventh.
- Preview sign-in took the per-origin shape, not the relay through prod.
  - « Lance le signin de preview » was read as the shorter design, and the
    reply named the console step without saying the relay was dropped.

## Root cause of occurrence

*Thought an approved realignment covers every change it implies, actually
the operator approves only the changes the question names.* (Method)
`CLAUDE.md` already said « Removing […] anything a user sees beyond the ask
is a product call […] List each one in the question » (since `37f0cc628`).
The realignment step of `/specification` did not, and that step is where the
list was written.

## Detection failure causes

- **Validation:** the visual validator checks the spec, and the spec said
  Google only. It agreed with the defect.
- **Sweep:** PR #493's sweep read the operator's messages through a script
  that dropped the two corrections, which
  `the-operator-messages-the-sweep-script-dropped` fixes.

## Countermeasure

PR #505 added email and password accounts next to Google, and a reset by an
organiser. The preview relay is offered to the operator as its own question.

## Eradication

**Type:** rule at the step that writes the list (level 5). Step 9 of
`/specification`'s standard now says that a canvas realigned on decisions
names, in the question, every element it removes or replaces, board by board.
A hook cannot tell which canvas element a sentence of a question names, so no
check is possible.

**Reference:** this entry's commit, in the kaizen pull request of PR #505.

**Proof it can fail:** none. A level-5 rule has no check to fail.

**Similar instances:** `grep -n "keeps only\|is gone" docs/features/*/*/spec/spec.md`
prints a match in six other specs (measured again in PR #507's sweep, after
PR #505's validator found the first count wrong). Which of them remove an
element, and whether a question named it, is unchecked.
