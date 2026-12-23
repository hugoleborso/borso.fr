# Technical validation — Every Last Loop screen fits the screen it opens on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: a4751597a99781248c427dc5ffb70139b451c3fe
- Run at: 2026-12-23T12:16:18Z
- Round: 2
- Reviewed: c1cbc8c1d98470baa1f51973e13ec72691d45dc5
- Touched workspaces: @borso-app/last-loop-lepin

This round reads `git diff b1211e6be3b062c6fcc93ee507cd383bb762d0ea..HEAD` under `apps/last-loop-lepin/site` and the spec. That is one source file, two test files and one moved sentence of the spec. The archipel changes in the same range are outside the brief. No merge commit is in the range, and no commit message dismisses a finding.

0 use cases of this diff routed to /visual-validation.

`O/` is `apps/last-loop-lepin/site/src/components/organisms/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Names | "When a word would break [...] only the points around the runner show their name and time" | O/timeline-names.hook.ts:33 | `const { width } = line.getBoundingClientRect();` then `hasRoomForEveryName(readPoints(line), { width, gap })`. Behaviour measured in R01 | PASS |
| A02 | 1. Frame | Spec edit | spec.md, behaviour 1 | "This gives back 62 px on every screen." moved back beside the footer. No claim changed | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04, `clientWidth` rounds up and names are shown with a broken word | `c1cbc8c1d` O/timeline-names.hook.ts:33. The round-1 input (ten stations, line of 558.66 px) now answers "not all shown" with no broken word. With the round-1 build, the same probe still shows every name and breaks "Départ" and "Passerelle". See the first note for the wider search | PASS |
| R02 | D04, no test of a line of fractional width | `c1cbc8c1d` `'hides the names on a line shorter than them by a part of a pixel'` at O/timeline-names.hook.test.tsx:74, width 73.6 for names that need 74, `expect(readAnswer()).toBe('false')` at :84. Red probe: with the width rounded to a whole pixel, this test fails and the other 4 pass | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 3 changed files | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the 3 changed files | no match | PASS |
| B03 | Types | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | `timeline-names.hook.ts` read in full | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed b1211e6be3b062c6fcc93ee507cd383bb762d0ea --coverage --reporter=verbose --maxWorkers=1` | 0. 4 files, 98 tests: timeline-names.hook, StationTimeline, App, screens-fit. The coverage table is empty for this selection, so C03 is the evidence for the hook | PASS |
| C02 | @borso-app/last-loop-lepin | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh b1211e6be3b062c6fcc93ee507cd383bb762d0ea apps/last-loop-lepin` | 0. timeline-names.hook.ts: 16 killed, 0 survived, score 100 | PASS |
| C04 | @borso-app/last-loop-lepin | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Names. A word would break on a line whose width is not a whole number | R02's test, O/timeline-names.hook.test.tsx:74; `expect(readAnswer()).toBe('false')` | PASS |
| D02 | Names. Every name shows while no word would break | `'draws the names only once they are measured, and shows them when they fill the line'` in O/timeline-names.hook.test.tsx, names of 74 px on a line of 74 px; `expect(readAnswer()).toBe('true')` | PASS |
| D03 | Names. Only the points around the runner show their name when a word would break | `'names only the points around the runner when a word would break'` in O/StationTimeline.test.tsx, now fed by `getBoundingClientRect`; `expect(listShownNames()).toEqual(['Le Pont', 'La Plage'])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The diff of this round | Any write path or per-process state | None. The only source change reads the width of an element, `const { width } = line.getBoundingClientRect();` at O/timeline-names.hook.ts:33 | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- How R01 was measured. Chrome, the real component, the built stylesheet and the web fonts, with the harness of round 1 rebuilt on this commit. 250 random sets of names, each on lines from 34/64 px too short to 4/64 px too long: none shown on a line too short, all shown from the exact width up, no broken word. The round-1 build broke words in the same probe. The search over the widths from 1024 to 1920 px found 0 breaking sets among 58 candidates, against 24 widths in round 1. 10,320 random lines at 307, 323, 391.56 and 543.56 px had no broken word.
- `getBoundingClientRect` includes CSS transforms, borders and padding, which `clientWidth` treats differently. The line has no border and no padding (`p-0`), and a search of the site found no scaled ancestor around it, so the two differ only by the rounding.
- Still open from round 1: the badge "Live" is no longer shown from 768 to 1279 px, which removes something a user sees. The spec states it with its reason. Did the operator see that line?

## Verdict: PASS
