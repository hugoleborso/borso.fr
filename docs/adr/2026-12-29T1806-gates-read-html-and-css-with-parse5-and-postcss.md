# ADR-2026-12-29T1806: The gates read HTML with parse5 and CSS with postcss

- **Status:** proposed
- **Date:** 2026-12-29
- **Deciders:** the agent, delegated by hugoleborso
- **Tags:** meta, area: gates

## Context

Three gates read the tags of a page, and one reads a stylesheet. They read them
with patterns of their own, then with `scripts/html-tags.pl`, a reader of 32
lines. HTML has rules a pattern does not know. A browser ends an
empty comment at once, keeps the first of two attributes of one name, and lets an
unquoted value hold an apostrophe. The reader got five such pages wrong, and
the gate then printed success on each (measured 2026-12-29, listed under Option
B). The gates now share one Node process, so a parser is loaded once for all.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | author | high | A plain script ships un-bundled and answers 404 | the defects refused before the merge |
| It reads a page as the browser and the build do | author | high | A tag read wrongly is a defect nobody reports | five hard pages, planted |
| Cost of one commit | author | medium | The gates run at each commit | time of the runner |
| Code of ours to keep | author | medium | Each new spelling was one more fix | lines kept |

## Decision

**parse5 for HTML and postcss for CSS.** Both were already in the lockfile,
through `jsdom` and Vite, and Vite reads the pages it builds with parse5. They
are now declared in the root `package.json`.

## Consequences

- `+` The five pages are refused, and each has its row in `scripts/gates/planted-defects.test.ts`.
- `+` `scripts/html-tags.pl` is deleted, and no gate needs perl.
- `+` A stylesheet that does not parse is refused with its line, where the greps passed it.
- `-` Two more versions for Dependabot to raise in the root manifest.
- `-` Vite carries its own copy of parse5, one major behind (`^7.2.1`), so the two could one day read a page differently.
- `~` parse5 repairs a broken page as a browser does. The gate therefore also lists each `<script` it finds in the text, and refuses one that parse5 did not turn into a tag.

## Alternatives considered

### Option A — parse5 and postcss (chosen)

- **Raised by:** author
- **Summary:** One helper of the gates, `html-tags.utils.ts`, lists the tags of a page with parse5. The stylesheet gate walks the rules and declarations postcss returns.
- **Strengths:**
  - Reads the five pages as a browser does.
  - Nothing new is downloaded.
- **Costs:**
  - 480 KB and 364 KB on disk, already there.
- **Rationale:** it wins on the grammar, which is where the defects were. Both pass the threshold of `docs/standards/13-dependencies.md`:

| Row | parse5 | postcss |
| --- | --- | --- |
| Name | `parse5` | `postcss` |
| Version age | 8.1.1, published 2026-11-07 | 8.5.32, published 2026-10-26 |
| Maintained | last release 2026-11-07 | last release 8.5.35, 2026-12-11 |
| Source | github.com/inikulin/parse5 | github.com/postcss/postcss |
| Licence | MIT | MIT |
| Install script | none, nor in `entities` | none, nor in `nanoid`, `picocolors`, `source-map-js` |
| Vulnerabilities | none (`pnpm audit`, 2026-12-29) | none (same run) |
| Downloads, week of 2026-12-22 | 249,683,511 | 463,954,544 |

### Option B — keep `scripts/html-tags.pl` and the greps (rejected)

- **Raised by:** author
- **Summary:** Do nothing. The reader stays and learns each spelling as it is found.
- **Strengths:** No declared dependency.
- **Costs:** It drops the script after an empty comment, and the one after a string that opens a comment, returns both of two `type` attributes, and drops a tag with an apostrophe or an unclosed quote in a value (measured, each page given to the script).
- **Rejection rationale:** it loses on the grammar, and no weight makes a wrong reading acceptable in a gate.

## Scores

|             | Option A | Option B |
|---|---|---|
| Changes the app | ✓ the five pages are refused | ✗ the five pages pass |
| Reads as the browser | ✓ the parser of the HTML standard | ✗ wrong on five of five |
| Cost of one commit | ✓ one process for all the gates | ✗ one perl start for each page |
| Code to keep | ✓ `html-tags.utils.ts`, no grammar in it | ✗ a grammar of our own |

## Implementation pointers

- Files: `scripts/gates/html-tags.utils.ts`, `scripts/gates/stylesheet-contents.gate.ts`, `package.json`
- Dantotsu: `docs/dantotsus/a-gate-that-recognised-nothing-printed-success.md`
