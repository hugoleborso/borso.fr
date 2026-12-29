# ADR-2026-12-08T1126: Screenshots live on an orphan branch per pull request, never on main

- **Status:** accepted
- **Date:** 2026-12-08
- **Deciders:** Hugo Borsoni
- **Tags:** meta, validation, devx
- **Supersedes:** ADR-2026-09-21T0819 (its clause that keeps FAIL screenshots in git)

## Context

ADR-2026-09-21T0819 sent passing screenshots to the previews CDN and kept the ones a FAIL row
cites in git. The growth did not stop. On `origin/main` at `20709e04`, 1,678 image and recording
files sit under `docs/` and weigh 43.7 MB in the tree (measured with `git ls-files | du`). The
pack is 215 MB. PR #389 alone added 186 validation images, all from FAIL rounds, and PR #465
added five more today. Validation runs in rounds, and every round before the last one is a FAIL,
so the FAIL set is most of the evidence, not a small fraction. Mockups and audits land under
`docs/` the same way, with no gate. The operator asked that screenshots go to an orphan branch
and never reach main, because the repository grows too much.

Two constraints close doors. Merges into main are true merge commits, so a file any branch commit
adds stays in main's history even once a later commit deletes it. And a default clone fetches
every `refs/heads/*`, so a branch keeps its blobs in every clone for as long as it exists.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | low | Only agents and reviewers read screenshots. | No app file changes. |
| Main stops growing with images | operator | high | The operator's ask. | `scripts/gates/run.ts --since origin/main` on each PR. |
| FAIL evidence stays reachable from its report | author | high | A FAIL report without its screenshot is unrebuttable. | The report's URL answers 200. |
| Images can leave every clone later | author | medium | Only deleting a ref removes blobs from future clones. | One ref per pull request can be deleted alone. |
| Works from a session with no extra rights | author | medium | Sessions push branches but S3 writes can be denied. | The probe push of `screenshots/claude/dazzling-planck-j9muvq` succeeded and its raw URL answered 200. |

## Decision

**One orphan branch per feature branch, `screenshots/<branch>`.** No image or recording is ever
committed under `docs/` on a feature branch, outside `docs/assets/`. A screenshot a FAIL row
cites, and every screenshot when the CDN upload is denied, goes to `screenshots/<branch>` through
`scripts/pr/publish-screenshots.sh`, which builds the commit with a private index and never
touches the worktree. Reports cite it by its `raw.githubusercontent.com` URL. Passing screenshots
stay on the previews CDN. `scripts/gates/no-media-in-docs.gate.ts` refuses an added image under
`docs/` in pre-commit, and reads every commit of the range in CI.

## Consequences

- `+` Main's history stops gaining images from validation, mockups and audits.
- `+` A FAIL screenshot no longer expires after 60 days: it lives as long as its branch.
- `+` Each pull request's images leave every future clone the day its orphan branch is deleted.
- `-` Until a branch is deleted, a default clone still downloads its images, because clones fetch every branch.
- `-` The repository gains one remote branch per pull request that publishes a FAIL screenshot.
- `-` The 43.7 MB already on main stays. Removing it needs a history rewrite, which ADR-2026-09-21T0819 refused.
- `~` `.husky/pre-push` skips its gates for a push of only `screenshots/` refs, since they hold no code.

## Alternatives considered

### Option A — One orphan branch per feature branch (chosen)

- **Raised by:** operator
- **Summary:** `screenshots/<branch>`, created on the first publish, appended on each later one.
- **Strengths:**
  - Nothing reaches main.
  - One writer per branch, so pushes never race.
  - Deletable per pull request.
- **Costs:**
  - One branch per pull request with FAIL evidence.
- **Rationale:** It meets the ask and keeps the clone cost removable one pull request at a time.

### Option B — Keep FAIL screenshots in git (rejected)

- **Raised by:** author
- **Summary:** The status quo of ADR-2026-09-21T0819.
- **Strengths:** No new script.
- **Costs:** Every FAIL round adds its images to main for good.
- **Rejection rationale:** Loses on "main stops growing", the operator's ask.

### Option C — One shared orphan branch `screenshots` (rejected)

- **Raised by:** author
- **Summary:** Every pull request writes its own folder on one branch.
- **Strengths:** One ref to list.
- **Costs:** Concurrent sessions race on one tip, and its images can only leave clones all at once, by rewriting it.
- **Rejection rationale:** Loses on "images can leave every clone later".

### Option D — Every screenshot to the orphan branch, CDN dropped (rejected)

- **Raised by:** author
- **Summary:** PASS screenshots too, and `screenshots.yml` would read the branch instead of S3.
- **Strengths:** One transport, no AWS write.
- **Costs:** Rewrites the CDN gallery workflow, and every PASS run then weighs on clones until deletion.
- **Rejection rationale:** The CDN already keeps PASS images out of git and expires them. Shifting
  the weight onto "works with no extra rights" would flip it.

### Option E — A ref outside `refs/heads/` (rejected)

- **Raised by:** author
- **Summary:** `refs/screenshots/<branch>`, which a default clone does not fetch.
- **Strengths:** No clone ever downloads the images.
- **Costs:** Not a branch, so it departs from the ask, and the session proxy's acceptance of such a push is unknown.
- **Rejection rationale:** Loses on "works from a session". Revisit if clone size becomes the complaint.

## Scores

|  | A per-branch orphan | B status quo | C shared orphan | D all to orphan | E custom ref |
|---|---|---|---|---|---|
| Main stops growing | ✓ nothing merges | ✗ FAIL rounds land | ✓ nothing merges | ✓ nothing merges | ✓ nothing merges |
| FAIL evidence reachable | ✓ raw URL | ✓ relative path | ✓ raw URL | ✓ raw URL | ✓ by commit URL |
| Images can leave clones | ✓ delete one branch | ✗ never | ✗ rewrite needed | ✓ delete one branch | ✓ never fetched |
| Works with no extra rights | ✓ probe pushed | ✓ plain commit | ✓ branch push | ✓ branch push | ✗ unknown |

## Implementation pointers

- Files: `scripts/pr/publish-screenshots.sh`, `scripts/gates/no-media-in-docs.gate.ts`, `.husky/pre-commit`, `.husky/pre-push`, `.github/workflows/ci.yml`, `.claude/skills/visual-validation/SKILL.md` step 7, `.claude/skills/visual-validation/standard.md` *Where evidence lives*.
- Commit: stamped by /after-task-kaizen on merge.
- Related ADRs: ADR-2026-09-21T0819, whose FAIL clause this replaces.
