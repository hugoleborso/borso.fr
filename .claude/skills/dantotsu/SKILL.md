---
name: dantotsu
description: Use when the user asks for a Dantotsu, a root-cause analysis (RCA), five whys or a post-mortem of a defect. Writes one entry under `docs/dantotsus/`, as a proposal when he asked for analysis and with a shipped eradication when the fix is chosen.
---

# Dantotsu: one defect, understood to the way we work

Find the belief that made the faulty code feel right and the work condition that made it safe to hold, then remove that condition. Read [`standard.md`](./standard.md) first.

The analysis is work of its own, done before any product code. The saved workflow `kaizen` runs it, on one defect or on many. [`stations.md`](./stations.md) holds the checkpoints each challenge grades. Write the entry from the piece it accepted.

## Two modes

- **Analysis**, the default. Write the countermeasure and the eradication as proposals with their cost, then ask which to ship. Change no product code. The entry says so on its first line, with `eradication-kind: knowledge` and `fix-commits: none (proposal under review)`.
- **Fix.** The operator chose the fix, or a sweep after a merge writes its defects. Ship both.

## Before writing

- Put the period's defects side by side. Several that share a work condition are one dantotsu, with a row each.
- Read the entries sharing two tags with it (`pnpm exec tsx .claude/skills/dantotsu/scripts/list.ts`). One that covers it goes in `recurs:`, and gains a row that `passes`. Why its fix failed is the root to dig.
- Reproduce the defect. If the feature is unused, propose deleting it.
- Before you call a vendor's behaviour a bug, read in its documentation whether our use is normal.
- Each way the review of the causes returns is a row of the *Eradication* table, or cannot occur once what let the defect in is gone.

## The entry

Copy the [template](../../../docs/dantotsus/_template.md) to `docs/dantotsus/<slug>.md`. A gate holds its headings, front matter, title and proof. The slug is the short form of the title.

**User impact.** What the user saw against what they should have seen. Exact numbers, with who measured.

**Causal chain.** The drawing `standard.md` describes, as nested bullets.

- « Parce que » is true between every two nodes. A chain is causes, never a succession of events.
- Each node is a state someone observed, with its real code, actual beside expected, under its concrete name.
- The root cause is the last node, and the eradication treats that one.
- The line of defect, when one exists, is quoted mid-chain. The chain goes on below it to the way we work. « V8 stores integer keys slowly » was too low for a red `main`: 28 pushes had landed on it. « The schema refuses 129 characters » was too low for a wrong message: a business decision lived outside the pure functions.

**Root cause of occurrence.** *Thought ___, actually ___*, proven by a replay or a quoted source. Knowing the « actually », its author writes the right code the first time.

**Detection failure causes.** The specific reason each layer missed it, in firing order. "There was no test" is pushed to why.

**Options.** Three or more, one read where it ships and one that only deletes. Each was run on the defect and on harder cases.

**Countermeasure.** The minimal change that repairs this occurrence, on the same rule as the eradication.

**Eradication.** It changes how the thing is made, and it is radical. With the same false idea, the next author cannot write the defect in any application.

- Delete the exemption, copy or step that let the defect in, then make the right line the easiest to write, on the ladder of [`docs/dantotsus/README.md`](../../../docs/dantotsus/README.md). An edit to a document is `knowledge`.
- A check is inspection and stock. It ships only when no structure holds the way, and it replaces another. A command nobody is made to run holds nothing. Neither does a list kept by hand.
- A `removed` entry names what is gone and the search that finds no other copy, and has no table.
- Any other ends on a table. It holds the defect, each way the reviewer returned and each instance a search found. Run the mechanism on every row, in a test titled with the way when one can. One `passes` leaves the entry open.
- A vendor patch stops at `patches/<lib>/`, with the upstream pull request's body beside it.

## Front matter

`related-pr` introduced the defect. `zone` is where it lived, not where the fix landed. A vendor quirk with no causal chain is a `docs/knowledge/` entry.
