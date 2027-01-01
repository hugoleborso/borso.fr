# ADR-2027-01-01T0440: The workflow gate reads YAML with the yaml package

- **Status:** proposed
- **Date:** 2027-01-01
- **Deciders:** the agent, delegated by hugoleborso
- **Tags:** meta, area: gates

## Context

`scripts/gates/checks-run-before-the-merge.gate.ts` refuses a workflow that tests
or mutates the code only after the merge. It looked for `push:` or `schedule:` at
the start of a line, after two spaces. GitHub accepts a trigger as one word, as a
list and as a map, in a `.yml` or a `.yaml` file. The workflow deleted from `main`
was written again with each form, and the gate accepted thirteen of the fifteen
that start it after the merge (measured 2027-01-01).

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | author | low | No application changes | the files of the diff |
| It reads a workflow as GitHub does | author | high | A form read wrongly lets mutation back on `main` | fifteen forms of `on:`, planted |
| It accepts a workflow that is right | author | high | A refusal with no defect is worked around | the workflows of this repository, and the short forms |
| Code of ours to keep | author | medium | Each new form was one more pattern | the grammar held in the gate |

## Decision

**The `yaml` package.** It was already in the lockfile, through Vite, and is now
declared in the root `package.json`. The gate reads the workflow with it, and
refuses a job that judges the code unless each push of a pull request runs it.

## Consequences

- `+` The fifteen forms are refused, and `scripts/gates/planted-defects.test.ts` holds them.
- `+` A workflow that does not parse is refused.
- `-` One more version for Dependabot to raise in the root manifest.
- `-` The gate needs an installed `node_modules`, as the ones that read HTML and CSS do.
- `~` A workflow started by hand alone cannot judge the code either, because `kaizen-merge.yml` starts workflows that way after a merge.

## Alternatives considered

### Option A — the yaml package (chosen)

- **Raised by:** author
- **Summary:** `parseDocument` gives the triggers and the jobs, with the line of each job.
- **Strengths:**
  - One reading for each form GitHub accepts.
  - Nothing new is downloaded.
- **Costs:**
  - 1.4 MB on disk, already there.
- **Rationale:** it wins on the grammar, which is where the gate was wrong. It passes the threshold of `docs/standards/13-dependencies.md`:

| Row | yaml |
| --- | --- |
| Name | `yaml` |
| Version age | 2.9.1, published 2026-09-11 |
| Maintained | last release 2026-09-11 |
| Source | github.com/eemeli/yaml |
| Licence | ISC |
| Install script | none, and it has no dependency |
| Vulnerabilities | none on it (`pnpm audit`, 2027-01-01) |
| Downloads, week of 2026-12-24 | 288,232,079 |

### Option B — require the line `pull_request:` after two spaces (rejected)

- **Raised by:** author
- **Summary:** No parser. A file that judges the code and lacks that line is refused.
- **Strengths:** No declared dependency, and a form it cannot read is refused.
- **Costs:** It refuses `on: [pull_request, push]`, which is right. It finds the jobs by their indentation, so it misses one named `Every_App`.
- **Rejection rationale:** it loses on the workflows that are right, and still holds a grammar of ours for the jobs.

### Option C — do nothing (rejected)

- **Raised by:** author
- **Summary:** The gate keeps its two patterns.
- **Strengths:** No change.
- **Costs:** Thirteen of fifteen forms pass.
- **Rejection rationale:** the mutation of every application can return to `main` with `on: push`.

## Scores

|             | Option A | Option B | Option C |
|---|---|---|---|
| Changes the app | ✓ no application changes | ✓ the same | ✓ the same |
| Reads as GitHub does | ✓ fifteen of fifteen refused | ✗ jobs read by indentation | ✗ two of fifteen refused |
| Accepts what is right | ✓ every workflow here and the short forms | ✗ refuses `on: [pull_request, push]` | ✓ every workflow here |
| Code to keep | ✓ no grammar in the gate | ✗ a grammar of our own | ✗ one pattern for each form |

## Implementation pointers

- Files: `scripts/gates/checks-run-before-the-merge.gate.ts`, `package.json`
- Related ADRs: ADR-2026-12-29T1806, which made the same choice for HTML and CSS
- Dantotsu: `docs/dantotsus/the-inspection-that-came-after-the-merge.md`
