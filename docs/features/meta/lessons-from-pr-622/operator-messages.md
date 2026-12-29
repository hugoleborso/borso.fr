# What the operator asked and corrected around PR #622

Restated in engineering words, with no quote, because the repository is public. One transcript read, the one of the session that shipped PR #622. Times are UTC, on 2026-12-27.

## The feature

- The ask: checking that every screen of an app fits costs one command, not an agent that opens the screens one by one. The visual validator keeps its place and starts from the result of the command.
- Decided before the work: no image comparison, a failing screen blocks the pull request in CI, component tests rather than e2e. The concert ticket of Pragma stays as it is.
- 05:38: a warning about rebases. From then on the branch only merged `main`.
- 14:20: a request to push the exploratory tests before the end of the work.
- 14:33: the order to open the pull request as soon as it was ready.
- 18:49: the go to merge, once the pull request was green.

## Questions put to the operator during the work

- None that waited for an answer after the go.

## Facts only that session holds

- Three sites asked Google for their fonts. The walk blocks every other address, so it measured them in the fallback font of the machine. The walk was clean on the machine of the session and red on the CI runner, with 10 defects in Last Loop that no user has.
- Shipping the fonts did not end the difference. The Chromium of the session image draws fractional glyph widths, and the stock one of CI rounds them unless it gets `--font-render-hinting=none`. System font names also resolved to different files, until `scripts/screens/fonts.conf`.
- Eleven `@fontsource` packages entered Last Loop, Talos and borso.fr after the go.
- One test of the measure depended on the monospace font of the machine, and passed only on the session's.
- One mutant survived in the typed count of Pragma, and CI found it, not the session.
- The operator was told that Last Loop would keep its fonts offline. That was wrong, and corrected in the next message.
- The ADR of the fonts counted 11 new packages in the lockfile and five sites already on `@fontsource`. The review measured 10 and four. It also left out four rows of the library threshold.
- Each document fix after a green CI cost one more whole CI run. `main` moved twice during the last hour, and each move cost one more.
- A subagent left an empty file at the root of the container. The removal was refused by the safety check, so it stayed.
