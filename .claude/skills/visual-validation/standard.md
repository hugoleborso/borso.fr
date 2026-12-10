# Visual validation — standard

Why the gate exists and where its edges are. The rows the validator builds, its
tooling and its report format live once in
[`../../agents/visual-validator.md`](../../agents/visual-validator.md). The
dispatch brief is in [`template.md`](./template.md).

## What a visual validation is

A visual validation **opens the implemented feature in a browser and checks,
point by point, that every assertion the spec makes about visible behaviour
holds.** It catches code that compiles but renders nothing, buttons that do not
do what the spec says, edge cases the implementer never tried, and a layout
right only at the developer's resolution. A failing one halts the push. There
is no half-credit.

## Why standalone

The agent that implemented a feature, asked to validate it, finds it fine. The
validator runs in a fresh Agent invocation with no chat history, no
implementation summary and no narrative pressure. The dedicated agent's
definition carries the rules, which is why `general-purpose` is never
dispatched.

## Why the row rules exist

- **One row per artefact.** The band's panel in `pragma`'s audience-voting spec
  carried five things, and the checklist asked only whether a round could be
  opened from it. The panel shipped on a PASS without the live standing the
  feature existed to show. See
  [`the-panel-that-paid-for-a-poll-it-never-rendered.md`](../../../docs/dantotsus/the-panel-that-paid-for-a-poll-it-never-rendered.md).
- **Write reachability.** A setlists index listed only concerts that already
  had a setlist, so a band whose every concert had one could create no other
  anywhere. The row asks whether anything creates the record, not whether
  this screen does: on PR #473 talos's agents wrote commitments, and a FAIL
  for the screen's missing button held the pull request 3 h 17 min for a
  product answer. See
  [`the-create-button-question-that-held-a-finished-pr.md`](../../../docs/dantotsus/the-create-button-question-that-held-a-finished-pr.md).
- **Pixel-content checks.** DOM assertions pass on an image that never
  rendered.

## What does not get validated

- Performance metrics that need a baseline (LCP, INP, bundle size).
- Cross-browser parity. The validator runs Chromium only.
- Pixel-perfect diff against a golden image, unless the spec asks for it and
  the golden images are checked in. Design-bundle fidelity is the exception
  the agent describes.

## Verdict semantics

One tag per assertion:

- **PASS**: observed to hold, with a screenshot or a deterministic check in
  the row.
- **FAIL**: observed not to hold, with the screenshot or the contradicting
  value.
- **UNVERIFIABLE**: not concrete enough to test, or a tooling limit prevents
  observing the state, with a one-line note.

## Where evidence lives

The report is always committed. No screenshot is, per
[ADR-2026-12-08T1126](../../../docs/adr/2026-12-08T1126-screenshots-live-on-an-orphan-branch-per-pull-request.md):
a merge keeps every branch commit in main's history, so an image committed on the branch
stays in every clone for good, even once deleted. `scripts/check-no-media-in-docs.sh`
refuses one under `docs/` in pre-commit and CI.

- **A screenshot a FAIL row references goes to the orphan branch `screenshots/<branch>`**,
  through `scripts/pr/publish-screenshots.sh`. A FAIL report without the screenshot it
  references is unrebuttable, and that branch keeps it as long as the branch lives.
- **Every other screenshot waits in the gitignored `.pending-upload/`**, then `/open-pr`
  publishes it to the previews CDN, which expires it after 60 days. The report cites it by its
  published URL, never by a local path.

**When the CDN upload is denied, publish everything to the orphan branch.** A denial is not a
failed validation. It needs `s3:PutObject` on the screenshots prefix, which
[`docs/aws-setup.md` §12.6](../../../docs/aws-setup.md) grants by hand. Before the report's
first commit, rewrite its URLs to the ones `scripts/pr/publish-screenshots.sh` printed, and
say so in one line. Dropping a PASS run's evidence would turn the report into "trust me".
