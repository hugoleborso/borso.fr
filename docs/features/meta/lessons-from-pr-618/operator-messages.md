# What the operator asked and corrected around PR #618

Restated in engineering words, with no quote, because the repository is public. One transcript read, the one of the session that shipped PR #618. Times are UTC, on 2026-12-27.

## The feature

- The ask came out of a talk on what must hold everywhere. Two changes made at once are kept where they touch different parts, as Git merges. Where they touch the same part, the first passes and the second is refused with a clear error.
- One product decision came after the build had started. A deletion in Pragma always goes through, even over a change its author never saw, and nobody is told. The specification had not asked it.
- 16:55: the go to merge, once the pull request was green.

## Questions put to the operator during the work

- Whether to cut the name of a chosen track file in the middle on the settings screen of Last Loop. No answer. The name stays whole, as before.
- Whether to replace the data of the Pragma preview by sample data, to play two changes at once on the production database engine. No answer, so not done.

## Facts only that session holds

- Two sessions built the merge of two organisers' changes in Last Loop at the same time. PR #615 reached production first, and this branch met 47 conflicts. It kept the mechanism of `main`.
- The first version of the check refused a member who was alone in Pragma. The phone named a default, a trimmed text or a status that the server stored otherwise. The tests of the forms ran on a stubbed server that accepted those values. `apps/pragma/test/one-member-alone.test.ts` now plays them on the real API.
- Last Loop took ten technical reviews. Several rounds each found one more write that a deleted edition still accepted, until a write had to take the kept edition as an argument.
- The visual reports of Last Loop failed on one behaviour in several rounds, a sentence of two lines on the smallest phone. Part of what they named was already so on `main`. The operator reworks those screens himself.
- The pull request went red twice on tests its changes did not cause. `apps/pragma/browser/restart.browser.test.ts` closed the browser before the phone had kept the last answer. `apps/pragma/cdk/test/stack.test.ts` bundled handlers no assertion reads, and took 39 s against 9 to 14 s before. Both were fixed at their cause. The stack tests of the other applications still bundle.
- Each of these reds cost one more pre-push and one more whole CI run.
- `apps/last-loop-lepin/test/burst/shotgun-burst.ts` cannot finish on a preview. Its last read needs an organiser, and the preview takes the production list of organisers. PR #615 met the same limit when it filmed its video.
- The preview of Last Loop had lost the fixture of its open registration two hours after the burst seeded it. Who seeded it again is not known.
