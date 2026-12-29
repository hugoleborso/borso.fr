---
name: dantotsu
description: Use when the user asks for a Dantotsu, a root-cause analysis (RCA), five whys or a post-mortem of a defect. Writes one entry under `docs/dantotsus/`, as a proposal when he asked for analysis and with a shipped eradication when the fix is chosen.
---

# Dantotsu: one defect, understood to its misconception

Understand the belief that made the faulty code feel right, then make that class of defect unable to return. Read [`standard.md`](./standard.md) first.

## Two modes

- **Analysis.** The operator asked to understand a defect before choosing a fix. Write the countermeasure and the eradication as proposals, each with its cost, then stop and ask which to ship. Change no product code. The entry opens with a one-line status saying so, with `eradication-kind: knowledge`, `fix-commits: none (proposal under review)`, and its table run on today's code.
- **Fix.** The operator chose the fix, or a post-merge sweep is writing its defects. List the ways first, then ship the countermeasure and the eradication that hold them.

When the request does not say which, it is analysis.

## Before writing

- Check the stock. `pnpm exec tsx .claude/skills/dantotsu/scripts/list.ts` lists the entries. Read each one sharing two or more tags with this defect. A defect an entry already covers goes in `recurs:`. Its way becomes a row of that entry's table that `passes` and links here, which reopens it.
- Reproduce the defect.
- Write the causal chain and the root cause in a file that holds nothing else, and hand it to the `dantotsu-reviewer` agent. It returns a deeper why and the ways that belief can show. Done when each is a row of the *Eradication* table.
- If the feature is unused, propose deleting it.

## The entry

Copy its [template](../../../docs/dantotsus/_template.md) to `docs/dantotsus/<slug>.md`. `scripts/quality/check-dantotsu-front-matter.ts` holds its headings, the front matter, the title and the table. The title is the measured gap, `<app or tool>: <what was measured> instead of <the standard>`, and the slug its short form. A section is done when each of its checkpoints holds.

### User impact

What the user saw against what they should have seen, without the solution. Exact numbers, with who measured.

### Causal chain

The drawing `standard.md` describes, from the symptom down to the trigger, as nested bullets.

- Each node is a machine state someone observed, with its actual and expected values. Never a missing solution.
- The trigger replays in seconds, by a named command.
- One line of defect, quoted, which the countermeasure changes.

### Root cause of occurrence

The misconception that made the faulty code feel right, in the form *thought ___, actually ___*.

- Names the misconception itself, not an element of the context, without "we did not know".
- Is proven: a demonstration anyone can replay, or the source you read this session, quoted.
- Had the developer known the "actually" part, they would have written correct code first time.

### Detection failure causes

Separate from occurrence: the specific reason each layer that could have caught the defect missed it, in firing order (typing, linter, local validation, CI, review, QA, monitoring). "There was no test" is pushed one step further, to why no test covered the path.

### Options

Three ways or more to remove the cause, one read where it ships. Each was run on the defect and on harder cases, and its cell holds what was measured. Weigh each by what it removes, not by its size.

### Countermeasure

The minimal change that restores the behaviour. It follows the same rule as the eradication, and removes the misconception instead of wrapping the failing path in a condition.

### Eradication

The mechanism that guarantees this class of defect cannot come back.

- A mechanism of the highest `eradication-kind:` reachable on the ladder in [`docs/dantotsus/README.md`](../../../docs/dantotsus/README.md). An edit to a skill, an agent, CLAUDE.md or a standard is `knowledge`, however it is described.
- It changes how the thing is made, never only how it is measured.
- A list kept by hand drifts, so it is no eradication. Read the fact from whatever decides it (the compiler, git, the tool list), or remove the need for it.
- The table holds the reported defect, each way the reviewer returned and each instance a search found. Run the mechanism on every row, and write `refused` or `passes` beside the file that ran it, a test titled with the way when one can. One `passes` makes the entry open: widen the mechanism, or say so.
- A vendor patch stops at `patches/<lib>/`, with the upstream pull request's body beside it. The operator decides whether to send it.

## Front matter

The gate cannot check two meanings: `related-pr` is the pull request that introduced the defect, and `zone` is the path where the defect lived, not where the fix landed.

A vendor quirk or a convention with no causal chain is a `docs/knowledge/` entry, not a dantotsu.
