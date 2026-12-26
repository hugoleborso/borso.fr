# Technical validation — A member turns a setlist into a Spotify playlist the band listens to in order

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/happy-hamilton-ysc8kj (reviewed in `worktree-agent-a1be11d9940a13539`)
- Base: f1948f29a76921f6991934f1934de6dcea94ec5b
- Run at: 2026-12-26T11:08:29Z
- Round: 2
- Reviewed: c18ed8d6c45aac25ce782ee75b6bd7ed411908e4
- Touched workspaces: @borso-app/pragma (site tests only)

This is round 2. The previous report is [`technical-validation-2026-12-26-1058.md`](./technical-validation-2026-12-26-1058.md), round 1, FAIL, reviewed at `5a03c6a6eda6f4d28d3bc0c3a109706df909c373`. This round reads only `git diff 5a03c6a6eda6f4d28d3bc0c3a109706df909c373..HEAD`, which is one commit, `c18ed8d6c`. It changes two test files, `SongsOffSpotifySheet.test.tsx` and `setlist-spotify-export.test.tsx`, and no source file and no line of the spec. Every row not listed here stands in the round-1 report.

The fix carries no new scope, so categories A and D are not walked again. The commit message dismisses no finding. It claims two fixes, and both claims were run as probes.

0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A04 | Result, line 36, and the decision's answer at line 93 | "Wherever a setlist screen names Spotify, the logo sits before the words" | carried from round 1, apps/pragma/site/src/components/organisms/SongsOffSpotifySheet.tsx:18,33 | `git diff 5a03c6a6eda6f4d28d3bc0c3a109706df909c373..HEAD --stat -- docs/features apps` lists the two test files and the round-1 report only. The spec still holds both readings, and the sheet title and the four notices still name Spotify with no logo | UNVERIFIABLE |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D03, no test fails when the setlist's Spotify menu entry loses its logo | `c18ed8d6c` apps/pragma/site/src/routes/setlists/setlist-spotify-export.test.tsx:141 (update entry), :153 (create entry, `expect(hasSpotifyLogo(entry)).toBe(true);`), :173 (dimmed entry, not connected). Probe: `brand: 'spotify',` deleted from SetlistHeaderActions.tsx:86, then `vitest run --project core` on the four test files exits 1 with 3 failed of 30, namely "creates the playlist, says so, links to it and lists the songs left out", "cannot be tapped twice while Spotify is answering" and "points to the Band tab on a setlist when no account is connected". File restored. The three states of the spec each have a failing assertion | PASS |
| R02 | D04, no test fails when the count of songs left out loses its logo | `c18ed8d6c` apps/pragma/site/src/components/organisms/SongsOffSpotifySheet.test.tsx:25, `expect(count.querySelector('svg[fill="#1ed760"]')).not.toBeNull();`, and apps/pragma/site/src/routes/setlists/setlist-spotify-export.test.tsx:134, `expect(hasSpotifyLogo(leftOut)).toBe(true);`. Probe: the `<BrandLogo brand="spotify" size={14} />` line deleted from SongsOffSpotifySheet.tsx:29, then the same run exits 1 with 2 failed of 30, namely "counts them, lists their titles on a tap, and closes" and "creates the playlist, says so, links to it and lists the songs left out". File restored | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/components/organisms/SongsOffSpotifySheet.test.tsx apps/pragma/site/src/routes/setlists/setlist-spotify-export.test.tsx` | no output, exit 0 | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -n " as "` on the two changed files | both print nothing | PASS |
| B03 | Standards checklist on changed source files | `git diff 5a03c6a6eda6f4d28d3bc0c3a109706df909c373..HEAD --name-status` | the fix changes no source file under `apps/` or `infra/`, and no `VOCABULARY.md` or `INVARIANTS.md`. Tests are outside the checklist | PASS |
| B04 | Standard 10: "a test name states the behaviour and the condition" | read the added lines | the fix adds no test. It adds assertions to four existing ones, and the helper `hasSpotifyLogo` at setlist-spotify-export.test.tsx:100 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 5a03c6a6eda6f4d28d3bc0c3a109706df909c373 --coverage --reporter=verbose` | 0. 2 test files, 7 tests passed: `site/src/components/organisms/SongsOffSpotifySheet.test.tsx` (2) and `site/src/routes/setlists/setlist-spotify-export.test.tsx` (5) | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | the fix adds or moves no `*.utils.ts`. The round-1 row C03 stands | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D03 | The setlist's Spotify menu entry carries the Spotify logo (not connected, create, update) | `it('points to the Band tab on a setlist when no account is connected', …)` at apps/pragma/site/src/routes/setlists/setlist-spotify-export.test.tsx:167, failing assertion at :173. `it('cannot be tapped twice while Spotify is answering', …)` at :146, failing assertion at :153. `it('creates the playlist, says so, links to it and lists the songs left out', …)` at :122, failing assertion at :141. See R01 for the probe | PASS |
| D04 | The Spotify logo sits before the count of songs left out | `it('counts them, lists their titles on a tap, and closes', …)` at apps/pragma/site/src/components/organisms/SongsOffSpotifySheet.test.tsx:21, failing assertion at :25. See R02 for the probe | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the fix write to a database or keep state | `git diff 5a03c6a6eda6f4d28d3bc0c3a109706df909c373..HEAD --name-status` lists two `.test.tsx` files, the round-1 report, the kaizen log and the hook-firings file. No `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no source file at all | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A04 stays UNVERIFIABLE, for the reason round 1 gave. The sentence at spec line 36 and the decision's answer at line 93 say "wherever a setlist screen names Spotify". The decision's question names only "the menu entry and the count", and the mockups draw the logo only there and on the header button. Read as written, the sheet title "Absents de Spotify" and the four notices `setlist.spotify.refused`, `.noSong`, `.notConnected` and `.connectionExpired` name Spotify with no logo. Read as the question scopes it, the code is complete. The fix commit changed neither the spec nor those texts, so the choice between the two readings is still open, and it is a product call.
- The message of `c18ed8d6c` says removing the logo of the count "fails one" test. The probe measured two, one in `SongsOffSpotifySheet.test.tsx` and one in `setlist-spotify-export.test.tsx`. Its other claim, three tests for the menu entry, is measured exact. The message understates the coverage and hides no defect.
- The three logo assertions select `svg[fill="#1ed760"]`, the colour `BrandLogo` gives Spotify. Would a second brand drawn in the same green, or a change of the brand colour, be told apart by a selector on the logo itself? No such case exists today.
- C01 exits 0 and its coverage summary prints `Statements : Unknown% ( 0/0 )`, as in round 1, where it was logged as friction. The run names both test files, so it is a pass.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
