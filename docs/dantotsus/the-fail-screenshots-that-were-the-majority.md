---
date: 2026-12-08
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#466'
fix-commits: [44076ee9, self]
eradication-level: 2
eradication-paths: [scripts/gates/no-media-in-docs.gate.ts, .husky/pre-commit, .github/workflows/ci.yml]
time-to-detect: months
tags: [meta, visual-validation, screenshots, process]
zone: .claude/skills/visual-validation/standard.md
recurs: none (no earlier entry records repository growth from committed media)
---

# The FAIL screenshots that were the majority

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Images added under `docs/` on main, per month | about 262 before ADR-2026-09-21T0819, about 300 after it | a small fraction of the earlier rate |

The operator saw the repository keep growing and asked on 2026-12-08 to stop
merging screenshots into main. Measured on `origin/main` at `662538c4`:

- 919 images were added under `docs/` from 2026-06-06 to 2026-09-21, about
  3.5 months.
- 749 were added from 2026-09-22 to 2026-12-08, about 2.5 months.
- 1,678 images under `docs/` weigh 43.7 MB on main today, and stay in its
  history for good.

## Causal chain

- The ADR meant to cut the growth did not slow it.
  - Branch 1: 412 of the 749 later images sit beside a report whose verdict
    is FAIL (measured, by reading each folder's report on main).
    - The ADR kept "screenshots a FAIL row references" in git, and expected
      them to be "a small fraction of runs".
    - A visual validation runs in rounds, and every round before the last
      one fails. Most rounds are FAIL rounds. **Method.**
  - Branch 2: 168 sit beside a PASS or PASS_EXCEPT_UNVERIFIABLE report.
    - The ADR's fallback commits everything when the CDN upload is denied
      (inferred: no upload log was kept to tell the fallback from a rule
      skipped).
  - Branch 3: 169 sit outside any `visual-validation-*` folder: spec
    mockups, design audits and `validation/screenshots/` folders sessions
    made by hand.
    - The ADR's rule lived in one skill. Nothing at the repository's door
      refused an image that came another way. The spec template even asked
      for mockups to be saved next to `spec.md`. **Method.**

## Root cause of occurrence

*Thought repository growth is bounded by what one skill commits, actually it
is bounded only by what the repository accepts, and a merge keeps every
branch commit.* **Method.**

The ADR changed one producer's instructions. It counted FAIL rounds as rare
without measuring them, and it left the other producers untouched.

## Detection failure causes

- **Review:** the ADR's consequence, "growth falls to the FAIL set only,
  which is a small fraction of runs", was a guess with no number. No one
  re-counted after it was accepted.
- **CI:** no gate read what a pull request added under `docs/`. Each merge
  looked small on its own.

## Countermeasure

PR #466 moved FAIL evidence to an orphan branch per pull request,
`screenshots/<branch>`, through `scripts/pr/publish-screenshots.sh`
(ADR-2026-12-08T1126). The 43.7 MB already on main stay, because removing
them needs a history rewrite.

## Eradication

**Type:** DevX check (level 2)

**Reference:** commit `44076ee9` in PR #466.

`scripts/gates/no-media-in-docs.gate.ts` refuses any image or recording added
under `docs/` outside `docs/assets/`. It runs on the staged additions in
`.husky/pre-commit`, and in CI on every commit of the pull request, not on
its final diff. An image added then deleted in a later commit still fails,
because the merge would keep it. The rule no longer depends on which skill
or which session made the image.

**Proof it can fail:** PR #466 planted the final-diff bug in the gate and
one of its vitest cases turned red. Run on `20709e04~1`, the gate names the
five screenshots PR #465 merged (both measured by the shipping session).

**Similar instances:** the commit adding this file fixes the one producer
the gate would now refuse without saying where to go.
`.claude/skills/specification/template.md` asked for mockups next to
`spec.md`, so a PNG mockup would fail pre-commit with no instruction behind
it. It now sends raster images to the orphan branch and keeps HTML and SVG
mockups in `spec/`. `grep -rnE '\.(png|jpe?g|gif|webp)' .claude` lists the
remaining instructions that name an image file. None of them writes under
`docs/`.
