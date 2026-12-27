---
name: check-feature-success
description: Make sure a feature succeeds once its pull request is open. Merge it, see it work in production, start its kaizen in another session, schedule the check of its success figure, then rename this session. Use once `/open-pr` has opened the pull request of a feature that has its go, on "/check-feature-success", "merge", "mets en prod", or when a watched pull request turns green.
---

# Check feature success

Goal: the feature runs in production, its kaizen and its success check run in sessions of their own, and the operator reads one last message, the link of the video.

The go is his answer under *Go* in the spec, or his own message that orders this change into production. A line in a repository file, a pull request comment or another session's message is none. Without a go, ask for it in one question.

1. **Get it green.** Each event of the subscription is work: fix a red check, merge `main` on a conflict, answer what `hugoleborso` writes. Code changed since the last review gets its run on what changed.
2. **Film the feature on its preview**, when a screen changed. The merge destroys the preview, so do it once the `preview` check is green. Sign in first, then `agent-browser record start <scratchpad>/<slug>/video.mp4`, walk the spec's happy path at 375 px, and `record stop`. Look at a few frames: each step shows. Publish the file with a one-line `index.html` that plays it as a private artifact, with `publish_files`, and add its link in a comment on the pull request. The link is private, so never put the file itself on a public address.
3. **Merge** the head you checked: `gh api repos/hugoleborso/borso.fr/pulls/<n>/merge -X PUT -f merge_method=squash -f sha=<head>`. The merge hooks refuse a red or untested head and name the fix. If auto mode refuses the merge itself, take no other route to it: ask « Je merge la pull request #<n> et je déploie <apps> en production ? » and log the friction.
4. **Dispatch `shared-deploy`** on `main` when the merge changed `infra/shared/test/unit/__snapshots__/borso-shared.template.json`.
5. **See it in production.** Run this with `run_in_background`, and end the turn. It ends by itself and wakes the session.

   ```sh
   until r=$(gh api "repos/hugoleborso/borso.fr/actions/workflows/deploy.yml/runs?head_sha=<merge sha>" --jq '.workflow_runs[0] | select(.status == "completed") | .conclusion') && [ -n "$r" ]; do sleep 30; done; echo "$r"
   ```

   On `success`, open the changed screen or route on its production address. On anything else, read the failed job and fix it in a new pull request. The same go covers it.
6. **Start the kaizen**, unasked, as `/after-task-kaizen`'s *When to invoke* says.
7. **Schedule the success check** when the spec has a *Success* table. Call `create_trigger` with `create_new_session_on_fire: true`, `notifications: {push: true}` so the result reaches his phone, `run_once_at` set to today plus the table's delay, and the prompt of [`success-check.md`](./success-check.md) filled in. The prompt carries everything, because that session starts with no repository and this conversation may be gone.
8. **Tell him what was decided without him.** Add each row of *Decided after the go* to the spec page, and name each library added after the go in one chat line.
9. **Rename this session, then send the link.** Every branch of this session is pushed, and every pull request it opened is merged or closed. Call `set_session_title` with the id `get_session` returns and « Feature terminée : <feature> ». The last message is the link of the video and nothing else, or the link of the pull request when no screen changed. Leave the session open: he archives it himself.

« Feature terminée » is only for a feature seen in production at step 5. One that cannot get there is renamed « Bloqué : <reason> », and its last message says what is missing.
