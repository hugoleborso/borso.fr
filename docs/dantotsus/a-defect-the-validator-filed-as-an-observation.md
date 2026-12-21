---
date: 2026-12-16
introduced-at: self-validation
detected-at: qa
severity: medium
related-pr: '#511'
fix-commits: [self]
eradication-level: 5
eradication-paths: [.claude/agents/visual-validator.md, .claude/skills/visual-validation/SKILL.md]
time-to-detect: hours
tags: [agents, validation, spec]
zone: .claude/agents/visual-validator.md
recurs: [the-edge-case-two-validators-graded-pass]
---

# A defect the validator filed as an observation

## User impact

On PR #511 the operator asked to be able to zoom out of the 3L course map. The session capped the zoom-out three levels past the track and opened the pull request. The operator opened the preview and wrote, at 10:01: « Tout est top sauf la carte en mode topo, il y a clairement un bug non ? Le visual validator l'a pas vu ? La map ne charge pas toutes les tuiles ».

| | Seen | Expected |
| --- | --- | --- |
| Topo basemap, zoomed out | the drawn contours in a 97 × 129 px square, empty background around it (report 0147, measured) | relief everywhere the map can go |
| The visual reports 0139 and 0147 | the empty background written twice in Notes as "observed, not a spec claim", verdict PASS | a FAIL row |
| The PR's Decisions table | "Past the contours the Topo basemap shows its plain background", as a consequence | a fix before the pull request |

## Causal chain

- The operator found the empty Topo background on the preview.
  - The pull request listed it as a consequence of the zoom-out cap.
    - The session read the reports' verdicts and moved their Notes into the PR body without asking whether each one was a defect.
      - The validator graded only spec claims, and wrote what it saw outside them as "observed, not a verdict".
        - The agent's assertion list had no row type for a defect the spec does not name, and its report template said Notes hold only the expansion of FAIL and UNVERIFIABLE rows.
          - The spec of the zoom-out said where zooming stops, never what fills the space zooming out uncovers.

## Root cause of occurrence

*Thought a validator grades the spec, so what the spec does not claim is outside its verdict. Actually the spec was written from what its author imagined, and the screens the change reaches show defects nobody imagined. A validator that sees one and passes the run hands the defect to whoever reads the Notes, and nobody did.* (Method)

The same habit cost PR #107 three validation rounds, where two validators graded PASS on a case no test covered ([`the-edge-case-two-validators-graded-pass`](the-edge-case-two-validators-graded-pass.md)).

## Detection failure causes

- **The validator agent:** step 2 built its rows from the spec only. Its row 5, reachability, is the one place it looked past the spec, and it covered writes, not looks.
- **The visual-validation skill:** step 5 told the session to give the verdict and list FAIL and UNVERIFIABLE rows. It said nothing about Notes.
- **The session:** CLAUDE.md says a defect the work finds is fixed in the same pull request. The session read the note as a tradeoff, because the note itself said it was not a verdict.

## Countermeasure

The operator answered « topo avec dezoome trouve le bon fond de caret ». The session put IGN contour and water tiles under the drawn contours, and report 1438 passed with every row of the new assertion 15 (measured, PR #511).

## Eradication

**Type:** Process change (level 5). A gate that reads the words of Notes would measure wording, not defects, so the change goes where the rows are built.

**Reference:** the commit adding this file.

- `.claude/agents/visual-validator.md` step 2 gains row 6: every defect seen on the screens and states the change reaches gets a `D` row that FAILs, spec or no spec. Its report template says a defect is never a note, and a bullet that expands no row is a product question starting with `Question:`.
- `.claude/skills/visual-validation/SKILL.md` step 5 makes the session read every Notes bullet. It fixes the defects in the same pull request and asks the operator the questions, and never moves either into Decisions as a consequence.

**Proof it can fail:** none runnable. The next report that writes a defect as a note breaks the template, and the session's reading step catches it.

**Rejected:** a check on the `visual-validation` hook that refuses a report whose Notes bullet starts neither with a row id nor `Question:`. It would hold the format, and a validator could still write a defect under a row id it does not fail.

**Similar instances:** report 1438 of the same PR noted a seam where the drawn contours meet IGN's during a held drag, and straight double lines across IGN's lake. The session reported both to the operator before the merge.
