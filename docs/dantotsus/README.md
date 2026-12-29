# Dantotsus — root-cause analyses with shipped eradications

One file per defect, on the sections of [`_template.md`](./_template.md).
Entries written before 2026-11-01 use the older Symptom and Root-cause
chain headings.

Standard at [`.claude/skills/dantotsu/standard.md`](../../.claude/skills/dantotsu/standard.md).
Skill at
[`.claude/skills/dantotsu/SKILL.md`](../../.claude/skills/dantotsu/SKILL.md).

## Eradication ladder

An entry names the kind of its mechanism in `eradication-kind:`. The
ladder, top is best:

0. **`removed`**: the exemption, copy, step or file that let the defect
   in is gone. The entry names it, with the search that shows no other
   copy is left. Try it before you build anything.
1. **`structure`**: a type or an API shape makes the defect impossible
   to express.
2. **`check`**: linter / type guard / pre-commit / actionlint /
   GritQL plugin rejects the misconception at lint or commit time.
   Inspection, so it replaces a check that exists.
3. **`patch`**: `patches/<lib>/<short>.patch` applied via
   `pnpm patch`, plus a `.md` with the upstream-PR body the human
   will paste. Agent does NOT open PRs against repos outside
   `hugoleborso/*`.
4. **`detection`**: alarm, synth-time test, integration test that
   catches the next instance before users see it.
5. **`knowledge`**: a triggered entry, only as floor when 0 to 4 are
   genuinely impossible.
   Pure-knowledge subjects belong under [`../knowledge/`](../knowledge/)
   instead.

A Dantotsu whose only eradication is "knowledge" is almost always
misclassified. Re-read the root-cause section and push harder.

## The level is computed

The kind says how strong a mechanism is, never how much of the class it
holds. A `removed` entry holds the whole class, so its *Eradication*
section needs two lines in place of a table: `**Gone:**` and `**Search:**`.
Any other kind ends that section on one table of ways: the
reported defect, then each other way the same belief can show, which the
`dantotsu-reviewer` lists before any solution exists. The mechanism is run
on every row.

- `refused`: the mechanism answered. It did not compile, the check failed,
  the alarm fired, or the hook printed the entry.
- `passes`: nothing answered. One such row makes the entry **open**,
  whatever its kind.

With every row refused, or the removal shown, the level is the rank of the
kind above.

A refused row stays true only while its mechanism is there. The gate fails
when a script or test its Run cell names is missing or empty, and when a test
named there does not carry the way. Name each file from the root. Whoever
removes a mechanism either removes what it guarded, and the entry becomes
`removed`, or writes `passes` on its rows, which opens it.

A defect that returns names the earlier entry in `recurs:`. Its way is
added to the earlier entry's table as a row that `passes` and links the
new entry, so the earlier one is open again.

Entries dated before 2026-12-29 typed their level by hand in
`eradication-level:`, on the kind alone. Read theirs as an upper bound.
They get the table only when a defect returns.

## Listing the entries

```bash
pnpm exec tsx .claude/skills/dantotsu/scripts/list.ts
```

It prints each entry with its computed level, newest first. Pass `--json`
for machine-readable output.

## Reading the frontmatter

| Field | Meaning |
| --- | --- |
| `introduced-at` | Stage where the defect was *born*. `conception` (design wrong), `implementation` (design right, code didn't match), `self-validation` (developer's checks didn't catch), `code-review` (reviewer didn't catch). |
| `detected-at` | Where the defect was *finally* caught. Walk the defence-in-depth ladder: typing → linter → local → ci → review → qa → staging → production → operator-deploy. |
| `severity` | User impact at the time of detection. `low`: nobody noticed. `medium`: degraded UX, recoverable. `high`: user-blocking or data-integrity. |
| `eradication-kind` | Kind of the mechanism, on the ladder above. `removed` if at all possible. |
| `fix-commits` | The actual commits that landed the eradication, not the original countermeasure. Always linkable. |
| `time-to-detect` | Wall-clock from "lives in main" to "we noticed". |
| `tags` | Topics for grep / future skill matching. |

Patterns to watch as the corpus grows:

- Many `introduced-at: conception` → design isn't getting enough scrutiny.
- Many `detected-at: production` with `high` severity → defence-in-depth has gaps.
- Many entries open → mechanisms are built on the reported defect. Ask the owner of the forms instead of listing them.
- Many `eradication-kind: knowledge` → we're settling for documentation when we could reach higher. Push back.

## Adding a new entry

The [`/dantotsu`](../../.claude/skills/dantotsu/SKILL.md) skill walks
the seven steps and produces a complete entry that matches
[`_template.md`](./_template.md). After-task sweep: see
[`/after-task-kaizen`](../../.claude/skills/after-task-kaizen/SKILL.md).
