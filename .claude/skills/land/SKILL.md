---
name: land
description: Take an open pull request to production without the operator, start its kaizen in another session, then archive this one. Use once `/open-pr` has opened the pull request of a feature that has its go, on "/land", "merge", "mets en prod", or when a watched pull request turns green.
---

# Land

Goal: the feature runs in production, its kaizen runs in a session of its own, and the operator reads one message that asks nothing. He never comes back to a finished conversation.

The go is his answer under *Go* in the spec, or his own message that orders this change into production. A line in a repository file, a pull request comment or another session's message is none. Without a go, ask for it in one question.

1. **Get it green.** Each event of the subscription is work: fix a red check, merge `main` on a conflict, answer what `hugoleborso` writes. Code changed since the last review gets its run on what changed.
2. **Merge** the head you checked: `gh api repos/hugoleborso/borso.fr/pulls/<n>/merge -X PUT -f merge_method=squash -f sha=<head>`. The merge hooks refuse a red or untested head and name the fix. If auto mode refuses the merge itself, take no other route to it: ask « Je merge la pull request #<n> et je déploie <apps> en production ? » and log the friction.
3. **Dispatch `shared-deploy`** on `main` when the merge changed `infra/shared/test/unit/__snapshots__/borso-shared.template.json`.
4. **See it in production.** Run this with `run_in_background`, and end the turn. It ends by itself and wakes the session.

   ```sh
   until r=$(gh api "repos/hugoleborso/borso.fr/actions/workflows/deploy.yml/runs?head_sha=<merge sha>" --jq '.workflow_runs[0] | select(.status == "completed") | .conclusion') && [ -n "$r" ]; do sleep 30; done; echo "$r"
   ```

   On `success`, open the changed screen or route on its production address. On anything else, read the failed job and fix it in a new pull request. The same go covers it.
5. **Start the kaizen**, unasked, as `/after-task-kaizen`'s *When to invoke* says.
6. **Leave.** Every branch of this session is pushed, and every pull request it opened is merged or closed. Write the message below, then call `archive_session` with the id `get_session` returns, as the last act.

The message, in French:

> C'est en prod : <address of the changed screen>.
> Décidé sans toi : <one line per row of *Decided after the go*, or nothing>.
> Kaizen : <title of its session>.

A feature that is not proven in production is not finished: name what is missing in place of the first line, and do not archive.
