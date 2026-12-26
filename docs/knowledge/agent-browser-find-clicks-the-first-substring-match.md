---
summary: '`agent-browser find role … --name X` without `--exact` clicks the first element whose name contains X, whatever the case, and prints `Done`. Add `--exact`, or click the ref a `snapshot` gives.'
triggers:
  commands:
    - '\bagent-browser\b[^;&|\n]*\bfind\s+role\b(?![^;&|\n]*--exact)[^;&|\n]*--name\b'
---

# `find role … --name` clicks the first substring match

The accessible name matches as a case-insensitive substring by default, and
`find` acts on the first match without saying how many there were (measured
on 0.45.0: `find role button text --name LL` returned `Suivre Camille Martin`).

| Asked | Clicked | Pull request |
| --- | --- | --- |
| `LL` | a runner's *Suivre Camille Martin* | #493 |
| `Marquer payé` | the button of the first row, another runner | #493 |
| `Games`, the tab | the tile *My games* | #596 |

Pass `--exact`, which makes the name an exact, case-sensitive match. When
several rows carry the same button, take the ref of the intended row from
`snapshot`. An application that uppercases with CSS is matched on the rendered
text, see [`agent-browser-cli-quirks.md`](agent-browser-cli-quirks.md).
