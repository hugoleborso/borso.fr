# ADR-{{id}}: {{short title naming the chosen path, never the question}}

- **Status:** proposed
- **Date:** {{date}}
- **Deciders:** {{operator name(s)}}
- **Tags:** {{feature-slug}}, {{area: cdk | data | observability | ...}}

<!-- Delete every comment and replace every {{placeholder}} before committing.
Keep the section names and their order. `scripts/gates/adr-criteria.gate.ts` reads
two of them, and every record shares them.

Status goes `proposed` on creation, then `accepted` once merged, stamped by
`/after-task-kaizen`. `superseded by ADR-<id>` and `deprecated` are the two
ends. Date is the creation date and never changes.

Replacing an accepted record: add `- **Supersedes:** ADR-<id>` to this header,
and set the old record's Status to `superseded by ADR-<this id>`. Both files
stay. Supersede when the evidence behind the criteria changed, when the system
grew a constraint the old record never modelled, or when another option wins on
the same problem. A typo is edited in place. Shifted weights with the same
winner, or an implementation that drifted, get a Revision block at the bottom.

If only one option is viable this is a constraint, not a decision. Delete the
file and write a code comment or a `docs/knowledge/` entry. -->

## Context

{{3 to 8 sentences. The problem, the observable forces (cost, latency, vendor
lock, schema drift) and the constraints that close doors before the trade-off
begins. Cite the spec and the plan row when one triggered this record. No
solution language here, only the question.}}

## Criteria

<!-- Written before any option is scored. Criteria listed after the choice
justify it and do not test it.
- 3 to 5 rows. Weight is high, medium or low, never a 1 to 5 scale.
- Record who raised each row, and write `operator` only for a criterion he gave.
  A library choice he ratified on the spec page needs no other question.
- The first row below always stays.
- A library that replaces hand-written code gets a coverage row: how many of
  the pieces it would replace it provides, counted from its exports.
- A source people search (a song catalogue, a place or address lookup) gets a
  result relevance row, scored by running the same realistic queries against
  every option and writing down where the expected result ranks. Relevance
  cannot be read from documentation. -->

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator \| author | high \| medium \| low | {{what a user sees or does differently}} | {{the render, the run or the number that shows it}} |
| {{criterion 2}} | operator \| author | high \| medium \| low | {{one-line tie to the context}} | {{...}} |
| {{criterion 3}} | operator \| author | high \| medium \| low | {{...}} | {{...}} |

## Decision

**{{Chosen option name}}.** {{One paragraph. The chosen option and the one-line
reason it beats the rest. Detail lives below.}}

## Consequences

<!-- At least two `-` lines. Every real choice closes a door, and a record
with no cost had lazy alternatives. -->

- `+` {{positive consequence 1, concrete}}
- `+` {{positive consequence 2}}
- `-` {{cost or closed door 1}}
- `-` {{cost or closed door 2}}
- `~` {{neutral implication: tooling, operations, audit}}

## Alternatives considered

<!-- The chosen option first, then each rejected one. At least two options.
One option is always not doing the thing, written as a real option: what the
product still does without the change and what living that way costs. Score
it and let it lose on the rubric if it loses.

An option the operator raised is never rejected by argument. When their
candidate loses, stop, say in one line which criterion it lost on, and ask.
Their yes rejects it. Silence does not, and neither does a paragraph of
reasons. Write their words under Operator's answer. -->

### Option A — {{name}} (chosen)

- **Raised by:** {{operator | author}}
- **Summary:** {{one paragraph}}
- **Strengths:**
  - {{strength tied to criterion 1}}
  - {{strength tied to criterion 2}}
- **Costs:**
  - {{cost in a concrete unit: dollars per month, MB, vendor lock}}
- **Rationale:** {{why this wins under the stated weights}}

### Option B — {{name}} (rejected)

- **Raised by:** {{operator | author}}
- **Summary:** {{one paragraph}}
- **Strengths:** {{...}}
- **Costs:** {{...}}
- **Rejection rationale:** {{the criterion this option loses on, and whether
  shifting the weights would flip the decision. A library that loses on
  something it cannot do cites the line of its source or the prototype run
  that shows it, never its documentation alone}}
- **Operator's answer:** {{required when Raised by is operator: their words
  rejecting their own candidate. Drop the line when the author raised it.}}

### Option C — do nothing (rejected)

- **Raised by:** {{operator | author}}
- **Summary:** {{what the product still does without the change}}
- **Strengths:** {{...}}
- **Costs:** {{what it costs to keep living that way}}
- **Rejection rationale:** {{...}}

## Scores

<!-- One cell per option and criterion, `✓` or `✗` with its justification. No
grades and no stars. If every cell of a row agrees, the criterion does not
tell the options apart, so replace it. -->

|             | Option A | Option B | Option C |
|---|---|---|---|
| {{criterion 1}} | ✓ {{justification}} | ✗ {{justification}} | ✓ {{...}} |
| {{criterion 2}} | ✓ {{...}} | ✓ {{...}} | ✗ {{...}} |
| {{criterion 3}} | ✓ {{...}} | ✗ {{...}} | ✓ {{...}} |

## Implementation pointers

<!-- The plan row that carries this decision links back here. A code comment
cites an ADR only where the reason is invisible at the call site. -->

- Spec: {{path to spec.md, with an anchor if relevant}}
- Plan: {{path to plan.md, naming the row}}
- Commit: {{SHA}}
- Files: {{path:line, path:line of the load-bearing call sites}}
- Related ADRs: {{ADR-<id>, ADR-<id>: supersedes, superseded by, builds on}}

<!-- Optional. Append one block each time evidence shifts. Never rewrite the
sections above after the record is accepted.

## Revisions

### Revision YYYY-MM-DD — {{reason}}

What changed: {{...}}
Why: {{...}}
Implication for the original decision: still valid | re-evaluate | supersede with ADR-<id>
-->
