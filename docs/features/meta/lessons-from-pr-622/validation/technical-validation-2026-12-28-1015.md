# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: af093ad02f9652da12516145e8c1d26294a3ce64
- Run at: 2026-12-28T10:12:57Z
- Round: 1
- Reviewed: 0df5ac81fb0860b9e733c5e4debd3de2f0a846ae
- Touched workspaces: @borso-app/last-loop-lepin

This is round 1 of the revision made since [`technical-validation-2026-12-28-0945.md`](technical-validation-2026-12-28-0945.md), a round 2 that failed on one row, R01. It reads only `af093ad02f9652da12516145e8c1d26294a3ce64..HEAD`: two fix commits, `abc219b45` and `5fa4b6102`, and two commits of reports. The other rows stand in the earlier reports. The commits dismiss no finding. 1 use case routed to /visual-validation (the rank of behaviour 14); out of scope for category D. I did not run the whole walk of last-loop-lepin, which is the visual validator's. I ran its two new screens, and my own script on a build of this commit.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 14, and R01 of the previous report | "A rank stays clear of what follows it, « ex aequo » included", on the page of a runner who is out | apps/last-loop-lepin/site/src/components/organisms/RunnerStandingPanel.tsx:86 | `flex w-min min-w-[min(30%,120px)] shrink-0 … px-2 py-3`. The failing case of R01, English at 320x568, now leaves 8 px on the left and 7.98 px on the right, where the word passed by 1.72 and 1.75 px. I measured a tied rank with the reasons `did-not-start`, `late` and `manual`, and the rank 250 with `did-not-start`, in both languages on the six sizes. That is 48 openings. The tightest gap is 7.98 px and `LAYOUT_SCAN` prints nothing | PASS |
| A02 | 14 | The wider column takes no room the title on its left needs | RunnerStandingPanel.tsx:75 | On the same 48 openings, the three lines of the left column stay at least 19.6 px from the dashed line, and the card does not overflow. The column is 104.6 px wide at its first size in English, where it was 85.2 px | PASS |
| A03 | Commit `5fa4b6102` | "centre the final rank on two lines, as its label" | RunnerStandingPanel.tsx:90 | `<strong className="text-center font-display type-40 font-black leading-none">`. The left and right gaps of the rank differ by 0.02 px at most on the 48 openings. In French at 1280x720 they are 13.22 and 13.22 px, where the last visual report read 4 and 22.44 px | PASS |
| A04 | 7, commit `abc219b45`, inventory row 29 | "The walk opens a tied runner in English, in the list and on their page, and names both defects on the code before" | apps/last-loop-lepin/test/screens/screen-walk.ts:360 and :760 | `name: 'live, runners tied, in English'` and `name: 'runner, out and tied, in English'`. On this commit, `pnpm screens last-loop-lepin --only 'in English'` prints `no defect on 2 screens and sheets, 72 measures`, exit 0. I put the old column widths back, then restored them. The command then exits 1 with `text "aequo", 36 px in a box of 28 px` in the list, and `text "aequo", 87 px in a box of 85 px` on the page | PASS |
| A05 | 7 | The rewrite of the shotgun screens through `shotgun(name, rest)` loses no screen | screen-walk.ts:421 | I compared the planned visits of the walk before and after. 312 visits became 318, the six new ones being the two new screens with their three kinds of data. None is gone. One field changed: `shotgun, no edition` now opens on 2 March 2027 in place of 18 September 2027 (see Notes) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `RunnerStandingPanel.tsx` read in full against every `reviewer` bullet, with its blueprint `organism-presentational`, and `screen-walk.ts` against `test-screen-walk` | The organism takes every value as a prop and fetches nothing. The variants of its texts stay lookup records. The `shotgun` helper has the shape of the `admin` helper of the same file. No finding | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` on the two changed files | No match, and the diff adds no assertion | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin, core tests | `scripts/pre-push-passed.sh af093ad02f9652da12516145e8c1d26294a3ce64` | 0, prints `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint`, so the run was skipped | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin, the two new screens | `pnpm screens last-loop-lepin --only 'in English'` | 0 | PASS |
| C04 | @borso-app/last-loop-lepin, build | `pnpm exec vite build`, into my own folder | 0 | PASS |
| C05 | the check on the tree | `scripts/check-stylesheet-contents.sh` | 0 | PASS |
| C06 | @borso-app/last-loop-lepin | Each `*.utils.ts` has its `*.utils.test.ts` | None missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 14: a rank stays clear of what follows it, « ex aequo » included | A layout only a browser shows. The walk now holds the case, and A04 shows it fail on the old widths | routed to `/visual-validation` |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --name-status` lists one component, the walk and documents. No file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Is the new date of `shotgun, no edition` meant? The helper gives every shotgun screen the opening date, and this one had the walk's default. The screen answers with no edition, so I found no defect in it, and the commit message does not mention the rewrite.

## Verdict: PASS
