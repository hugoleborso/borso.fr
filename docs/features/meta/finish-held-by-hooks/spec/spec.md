# A feature cannot ship on a failed check, or end half finished

## Who it is for

The operator, who gives one go and then leaves. Instructions alone held the last steps of a feature, and they did not hold. Replayed on nine merged pull requests, the rule below refuses six (#595, #597, #609, #615, #616 and #618), each for a newest report that says FAIL. Each agent also waits on a CI job. Its median went from 43 s to 177 s when #610 moved the type check and two package suites into it (measured on 93 green runs before and 23 after).

## Go

The operator, 2026-12-27, in his own message. He accepted the two gates and the removal of the instruction to read `main`, asked for the slow job and the developer experience to be looked into, and ordered the merge last, once the other sessions have finished.

## Behaviours

1. A pull request that changes the API or the site of an app is refused, at its opening and in CI, while the newest technical or visual report of a feature folder says FAIL. A later report of the same kind and folder answers it. A visual report counts for the apps it names, so a PASS for one does not answer the FAIL of another. A technical report counts for the branch, because each round takes up the blocking findings of the one before it.
2. A session that merged a feature is stopped at the end of its turn while a step is missing, and told which. A step whose call failed is missing. The kaizen session is owed when the merge changed `apps/`, `packages/shared/` or `infra/`. The scheduled check is owed when its spec holds a query under *Success*. The title is owed in both cases, and when the merge carried a spec.
3. That stop happens once a turn, so a step that cannot be done ends in the reply and never in a loop. A sweep and a dependency bump owe nothing.
4. The merge hook does not send the session to read the runs of `main`. A session that starts while the last finished `full-suite` or `deploy` run of `main` is red is told so.
5. A failure of the tooling job of `full-suite` is reported on its commit, as the other jobs are.
6. The job that reads commit messages is named `history-and-types`, after what it does. The suites of `infra/cdk` and `packages/shared` run in it only when a file they read changed. `full-suite` still runs both on every push to `main`.
7. A changed screen is opened in Safari on an iPhone simulator, on its preview, before the merge. It runs beside CI. When GitHub gives no Mac twice, the gap is written in the pull request and the merge goes on.

## Success

| Figure | Before | Target |
| --- | --- | --- |
| Median time of `history-and-types` on a pull request that changes no package | 177 s | 120 s at most |
| Features merged on a FAIL report | 6 of 9 replayed | 0 |

Both are read from GitHub and the merge commits, so no scheduled query of a production database is owed.

## Out of scope

- A subagent told to run `/route` after it did. Pull request #625 fixed it, and this branch keeps that version.
- Every screen of an app checked by one command, and the states of a game it opens. Pull request #622 brings both.
- The step of `/check-feature-success` that opens the iPhone is an instruction. No hook reads whether it ran.
