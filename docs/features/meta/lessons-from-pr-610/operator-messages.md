# What the operator asked and corrected around PR #610

Restated in engineering words, with no quote, because the repository is public. One transcript read, the one of the session that shipped the pull request. Times are UTC.

## The feature

- 2026-12-26: CI never takes more than five minutes. It came as the limit on turning each use case into an automatic journey.
- The tests cover the code mainly without a browser, with three critical journeys per application at most. Large refactors are accepted for that. Not part of PR #610.
- 2026-12-27: he pointed twice at conflicts on this pull request while the session worked on others, then asked that it alone be worked on.
- He asked what the running agents were for, while several worked on other pull requests at the same time.
- 07:20: the go to merge, after one closed question that gave the measured time and said that no application deploys.

## Facts only that session holds

- Wall time of five runs of `ci.yml` that reach every application: 317, 327, 282, 327 and 280 s, against 423 s before. The code of the third and fourth was nearly the same: one runner was about 60 % slower.
- The times in the first pull request body were simulated, and the first real run came late in the work.
- The spec was written after the code, when `check-feature-records` refused the pull request. That refusal came from CI, not from the push.
- The guard on one long test file failed twice in CI on its own pull request. The first split of the bot games was sized on a fast machine.
- The first review found that the walk of pragma's pages with one read missing had dropped 43 of its 254 reads to go faster, and that a standard had been reworded to match. The spec said that nothing was lost.
- Two tests asked for the same work many times, and neither showed in a list of slow files: the bubble of the robber made several browser calls per tile, and the opened boards measured one board for each number of players. The first also measured the bubble while it was still growing.
- Pushes failed under the load of agents that ran test suites on the same machine.
