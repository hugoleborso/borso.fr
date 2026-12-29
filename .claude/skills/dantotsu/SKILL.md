---
name: dantotsu
description: Use when the user asks for a Dantotsu, a root-cause analysis (RCA), five whys or a post-mortem of a defect. Writes one entry under `docs/dantotsus/`, as a proposal when he asked for analysis and with a shipped eradication when the fix is chosen.
---

# Dantotsu: one defect, understood to its misconception

A dantotsu investigates one defect until the developer understands the belief that made the faulty code feel right, then makes that class of defect unable to return. Read [`standard.md`](./standard.md) first.

## Two modes

- **Analysis.** The operator asked to understand a defect, or asked for a dantotsu before choosing a fix. Write the countermeasure and the eradication as proposals, each option with its cost, then stop and ask which one to ship. Change no product code. The entry opens with a one-line status saying so, at level 5 with `fix-commits: none (proposal under review)`.
- **Fix.** The operator chose the fix, or a post-merge sweep is writing its defects. Ship the countermeasure and the eradication, and record them in the entry.

When the request does not say which, it is analysis.

## Before writing

- Check the stock. `pnpm exec tsx .claude/skills/dantotsu/scripts/list.ts` lists the entries, and you read each one sharing two or more tags with this defect. A defect an entry already covers is a failure of that entry's eradication.
- Reproduce the defect.
- If the feature is no longer used, propose deleting the code.

## The entry

Copy [`docs/dantotsus/_template.md`](../../../docs/dantotsus/_template.md) to `docs/dantotsus/<slug>.md`. Its `##` headings are the only sections, in that order. `scripts/quality/check-dantotsu-front-matter.ts` holds them, the front matter and the title. The title is the measured gap, `<app or tool>: <what was measured> instead of <the standard>`, and the slug its short form. A section is done when each of its checkpoints holds.

### User impact

What the user saw against what they should have seen, without the solution, with exact numbers and who measured them.

### Causal chain

The drawing `standard.md` describes, from the symptom down to the trigger, as nested bullets.

- Each node is a machine state someone observed, with its actual and expected values. Never a missing solution.
- The trigger replays in seconds, by a named command.
- One line of defect, quoted, which the countermeasure changes.

### Root cause of occurrence

The misconception that made the faulty code feel right, in the form *thought ___, actually ___*.

- Names the misconception itself, not an element of the context, without "we did not know".
- Is proven: a demonstration anyone can replay, or the source you read this session, quoted.
- Passes the test: had the developer known the "actually" part, they would have written correct code first time.

### Detection failure causes

A second question, separate from occurrence: why each layer that could have caught the defect did not, in firing order (typing, linter, local validation, CI, review, QA, monitoring).

- Each cause names the specific reason that layer missed it.
- "There was no test" is pushed one step further, to why no test covered the path.

### Options

Three ways or more to remove the cause, one read where it ships. Each was run on the defect and on harder cases, and its cell holds what was measured.

### Countermeasure

The minimal change that restores the behaviour and shows the cause was understood.

- Follows the same rule as the eradication.
- Removes the misconception, rather than wrapping the failing path in a condition.

### Eradication

The mechanism that guarantees this class of defect cannot come back. Keep this heading word, which `scripts/standards/provenance.core.ts` reads.

- A mechanism, not a to-do list, at the highest rung reachable of the ladder in [`docs/dantotsus/README.md`](../../../docs/dantotsus/README.md): 1 structural impossibility, 2 DevX check, 3 vendor patch, 4 detection, 5 triggered knowledge entry. An edit to a skill, an agent, CLAUDE.md or a standard is level 5, however it is described.
- It changes how the thing is made. A change to how it is measured only guards.
- Weigh each option by what it removes, not by its size.
- A list kept by hand is not an eradication, because a second copy drifts. Read the fact from the file that already holds it, or remove the need for it.
- The mechanism has been tried: plant the defect on a scratch copy, run the check, paste its refusal, revert.
- Similar instances were searched for and listed, with the command that found them.
- A vendor patch stops at `patches/<lib>/`, with the upstream pull request's body beside it. The operator decides whether to send it.

## Front matter

The gate cannot check two meanings: `related-pr` is the pull request that introduced the defect, and `zone` is the path where the defect lived, not where the fix landed.

A vendor quirk or a convention with no causal chain is a `docs/knowledge/` entry, not a dantotsu.
