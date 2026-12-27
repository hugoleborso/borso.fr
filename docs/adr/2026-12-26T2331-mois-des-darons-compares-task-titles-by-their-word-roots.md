# ADR-2026-12-26T2331: Mois des darons compares task titles by their word roots

- **Status:** accepted
- **Date:** 2026-12-26
- **Deciders:** Hugo Borsoni
- **Tags:** similar-task, dependency

## Context

A member proposed « Don de sang » while « Donner son sang » was already at the vote. The operator asked for a check that says when a new task looks like an existing one. The titles are short, in French, and differ by word endings more than by typing mistakes. The screen already holds every title, 54 of them on 2026-12-26, so nothing has to be fetched. A language model would bring this application a secret, a price and a wait. The need is in [the spec](../features/mois-des-darons/similar-task/spec/spec.md).

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | « Qui dise si une tâche semble la même » | « Don du sang » finds « Donner son sang » among the 54 production titles |
| Stays quiet on different tasks | author | high | A question asked for nothing is answered without reading | « Aller chez le coiffeur » and « Faire du sport » on the same titles |
| Answers without a server | author | medium | No secret, no price and no wait | What the call needs |
| Weight on the phone | author | low | The site loads on mobile networks | Gzipped size of the built script |

## Decision

**Compare the word roots with `@orama/stemmers` and `@orama/stopwords`.** It is the only option run here that finds the reported duplicate and stays quiet on the different tasks, with no server.

## Consequences

- `+` « Don », « Donner » and « donner mon sang » are one task to the check.
- `+` Nothing leaves the phone.
- `-` Two words with one meaning stay two words. « Changer une ampoule » does not find « Remplacer les ampoules grillées ».
- `-` The script grows by 3.7 kB gzipped, from 280.2 to 283.9 kB, measured on two builds.
- `~` The threshold and the few French verbs it ignores are ours, in `similar-tasks.core.ts`.

## Alternatives considered

### Option A — word roots with the Orama packages (chosen)

- **Raised by:** author
- **Summary:** the French Snowball stemmer and stop word list, then the share of roots two titles have in common.
- **Strengths:**
  - finds « Donner son sang » for « Don du sang », « Donner du sang » and « faire un don de sang »
  - finds nothing for « Aller chez le coiffeur » or « Faire du sport »
- **Costs:**
  - two dependencies and 3.7 kB gzipped
- **Rationale:** it wins both high criteria.

### Option B — fuzzy search with `fuse.js` 7.5 (rejected)

- **Raised by:** author
- **Summary:** compares the letters of two titles and scores the distance, 0 being the same.
- **Strengths:** forgives typing mistakes.
- **Costs:** one dependency.
- **Rejection rationale:** it loses on both high criteria. Run on the same titles, « faire un don de sang » found nothing. « Donner mon sang » scored 0.59 against « Don de sang », while « Nettoyer les vitres » scored 0.50 against « Nettoyer le filtre du lave-linge », so no threshold separates them.

### Option C — ask a language model (rejected)

- **Raised by:** author
- **Summary:** the API sends the titles to a model and reads which ones mean the same. Not run.
- **Strengths:** would compare the meaning, so it should find the light bulbs.
- **Costs:** a secret, a price per proposal and a wait before the answer.
- **Rejection rationale:** it loses on answering without a server. Duplicates worded with other verbs only would flip the decision.

### Option D — do nothing (rejected)

- **Raised by:** author
- **Summary:** members read the list before proposing, and admins refuse the duplicates.
- **Strengths:** no code.
- **Costs:** two admins refuse each duplicate by hand, or the task counts twice.
- **Rejection rationale:** the duplicate of 2026-12-26 is what it gives.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ finds the reported duplicate | ✗ misses « faire un don de sang » | ✓ expected, not run | ✗ duplicates stay |
| Stays quiet on different tasks | ✓ nothing for the hairdresser | ✗ window cleaning finds the washing machine | ✓ expected, not run | ✓ asks nothing |
| Answers without a server | ✓ runs on the phone | ✓ runs on the phone | ✗ secret, price and wait | ✓ nothing to call |
| Weight on the phone | ✓ 3.7 kB gzipped | ✗ not built, 417 kB unpacked | ✓ none | ✓ none |

## Implementation pointers

- Spec: `docs/features/mois-des-darons/similar-task/spec/spec.md`
- Files: `apps/mois-des-darons/site/src/lib/similar-tasks.core.ts`
