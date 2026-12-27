# Lessons from PR #617

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | After the merge | The session followed the deploy and the runs on `main`, and the operator told it not to | A `sleep 30` loop on `deploy.yml`, then two readings of `full-suite`, still running | Step 5 of `/check-feature-success` ordered the wait. A session wakes on the events of a pull request, and a run on `main` sends it none, so the step could only poll | The kaizen skill, CLAUDE.md and the text of the `merge-deploys-prod` hook repeated the wait | refactor: the step and its three copies are gone, and the session's watch ends at the merge |
