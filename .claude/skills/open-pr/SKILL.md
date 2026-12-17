---
name: open-pr
description: Write a pull request title and body that fit a fixed budget — a 72-character title, a 200-character description, one flow diagram, one decisions table carrying its ADR links, one before-merge block, validation evidence and notable facts. Use when the user says "/open-pr", "open a PR", "create a pull request", when a PR body needs rewriting, or after `/technical-validation` and `/visual-validation`. Drafts from `template.md`, checks with `scripts/pr/check-pr-body.ts`, then posts.
---

# Open-PR skill

A PR body is an **index**, not a report. Depth lives in the tree the body links to — the ADR for a decision, `docs/features/<app>/<slug>/` for the walk that produced it, `docs/dantotsus/` for a trap found on the way. A body that restates CI is a copy that rots while the original does not: a gate table written here said 1411 tests while the suite ran 1426.

The budget is not advice. `scripts/pr/check-pr-body.ts` holds every limit and refuses a draft that breaks one, so the limits are written in one place and this document does not repeat them. Run it with no argument to read them.

## Steps

1. **Write the body file you will post.** Copy [`template.md`](./template.md) to the scratchpad as `body.md`, fill it, and end it with the attribution footer the harness requires. Every section is optional and every decision cell may be empty; an absent section says there was nothing, which is information. The file is posted exactly as written, so the title lives only in the call's `title` field, never in the file.
2. **Fill it from the tree, not from memory.** Each source answers one section:
   - **Decisions** — one row per ADR referenced by a commit on the branch, by a comment the diff touches, or by the plan. The ADR cell links it. A decision with no ADR goes in the row with an empty ADR cell and a line in *Notable* saying so.
   - **Flow** — the path the change added or moved, drawn from the diff.
   - **Validation** — what was run and what came back: suites, a browser pass, a live API call. A validator verdict of `PASS_EXCEPT_UNVERIFIABLE` puts each unverifiable row in its own `### Gap: <what>` block here: the assertion, the one-line reason, and the report path. A published screenshot is shown by the *Screenshots* comment that step 5b asks for, and the body names that comment and links the folder; a committed one is named by its path under `docs/features/<app>/<slug>/validation/`, where the *Files changed* tab renders it. A markdown image does not survive the GitHub MCP server, in the body or in a comment. This section is the only place the body's shape is written down, and `/visual-validation`, `/technical-validation`, `/implementation` and `/tech-lead-orchestrator` point here instead of describing headings of their own.
   - **Before merge** — the one command the operator runs before merging because the session lacks the rights, and what stays broken until he does. He never tests a preview, so a manual or device check is a gap under *Validation*. `check-pr-body.ts` refuses a block without exactly one command.
   - **Notable** — what a reviewer would otherwise find only by reading the diff.
3. **Pick the block shape.** *Before merge* and *Validation* are each written as blocks. A `<details>` toggle is the better read and the GitHub MCP body sanitizer deletes it, keeping the contents and flattening them — measured on PR #60 and visible in that PR's own stored body, which says so in place of the toggles it lost. So a body posted through `mcp__github__*` uses `### ` headings, and only a body posted through an authenticated `gh` uses toggles. The checker accepts either and `scripts/hooks/checks/github-pr-body.core.ts` refuses the toggle on the call that would eat it.
4. **Check it.** `pnpm exec tsx scripts/pr/check-pr-body.ts body.md --title '<title>'` — fix every violation it names rather than arguing with the count. The `open-pr` hook runs the same check on the title and body of the call that posts them.
5. **Post it** with REST, passing the same file. The hooks read the body before the command runs, so the path is literal and the file already exists: a body built with `$(...)`, a variable the same command did not assign a literal, or a file the same command writes is refused. `D=/abs/dir && gh api ... -F body=@$D/body.md` is read. Nothing is derived from the file between the check and the post.

   ```sh
   gh api repos/{owner}/{repo}/pulls -X POST -f head=<branch> -f base=main -f title='<title>' -F body=@body.md
   gh api repos/{owner}/{repo}/pulls/<pr_number> -X PATCH -F body=@body.md
   ```

   **`gh pr edit --attach` does not work from a hosted session, whatever the `gh` version.** The flag is real — 2.99.0 added it on 2026-09-01 — but the upload needs `POST /user/assets`, and every `*.github.com` host here is intercepted by the Claude Code proxy, which answers `403 sessions are bound to their configured repositories`; `gh pr create` also needs GraphQL, which answers `403 GitHub GraphQL is not available from Claude Code sessions`. Screenshots reach the body through step 5b instead.

5b. **Publish the pending screenshots, now that the number exists.** `/visual-validation` left a passing run's PNG screenshots and GIF recordings in `<validation_dir>/.pending-upload/<timestamp>/`, gitignored and uncommitted, per [ADR-2026-09-21T0819](../../../docs/adr/2026-09-21T0819-validation-screenshots-leave-git-for-the-previews-cdn.md). Upload them. **Leave the report alone:** it keeps the literal `<n>` it was written with, because a dated report under `validation/` is append-only and `scripts/check-dated-records-are-append-only.sh` refuses the edit in pre-commit and CI. The number lives in the folder URL the body and the *Screenshots* comment carry. PR #206's open-pr stage followed the old instruction here and was refused.

   ```sh
   bucket="$(aws ssm get-parameter --name /borso/shared/previews-bucket-name \
     --query Parameter.Value --output text)"

   {
     printf '<!doctype html><meta charset=utf-8><title>%s</title>' "$timestamp"
     printf '<style>body{margin:0;padding:2rem;background:#111;color:#eee;'
     printf 'font:14px system-ui}figure{margin:0 0 2rem}img,video{max-width:100%%;'
     printf 'border:1px solid #333}figcaption{padding:.5rem 0}</style>'
     for file in "$pending_dir"/*; do
       name="$(basename "$file")"
       case "$name" in
         *.png | *.gif) tag="<img src=\"$name\">" ;;
         *.webm | *.mp4) tag="<video src=\"$name\" controls loop muted></video>" ;;
         *) continue ;;
       esac
       printf '<figure><figcaption>%s</figcaption>%s</figure>' "$name" "$tag"
     done
   } > "$pending_dir/index.html"

   aws s3 cp "$pending_dir" "s3://$bucket/screenshots/pr-$pr_number/$timestamp/" \
     --recursive --only-show-errors
   ```

   Then ask GitHub Actions to show them on the pull request. One call:

   ```sh
   gh api repos/{owner}/{repo}/actions/workflows/screenshots.yml/dispatches -X POST -f ref=main -f 'inputs[pr]=<pr_number>'
   ```

   [`screenshots.yml`](../../../.github/workflows/screenshots.yml) lists `screenshots/pr-<pr_number>/` and posts or updates one comment headed *Screenshots*, with every folder newest first, two images per row, and `before-*.png` beside `after-*.png` when a folder holds both. A `.gif` is an image there like a `.png`, pairs the same way, and plays inline with an *(animated)* caption. It shows the first 30 images and links each folder it cut short. A `.webm` or `.mp4` gets one link line under its folder instead, because GitHub plays no video from an outside URL; that is why `/visual-validation` converts a recording to GIF before it reaches this step, and why an MP4 or WebM here is the fallback for when no encoder was installed. The workflow writes that comment with its own token, so the images render. Do not post the images yourself: `add_issue_comment` turns `![alt](url)` into a plain link, and the body hook refuses them. Keep `ref: main`, because the AWS role the workflow assumes trusts `main` and `pull_request` only, and a dispatch from another branch fails at sign-in. Every later push to the pull request refreshes the comment on its own.

   Also upload an `index.html` beside the files that shows every image and recording in the folder, because **the body gets the folder's URL and never a file's**. `scripts/hooks/checks/github-pr-body.core.ts` blocks a markdown image *and* a link whose extension is an image, since the GitHub MCP server wraps either URL in backticks and it renders as code. A directory URL carries no extension, so it survives both the hook and the sanitizer. The body points at the comment and keeps the folder as the fallback for when the workflow did not run:

   ```markdown
   ### What was checked

   Nine assertions at 375 px and 1280 px, all PASS. Shown in the Screenshots comment; [folder](https://screenshots-pr-<pr_number>.preview.borso.fr/<timestamp>/).
   ```

   If the dispatch is refused or the run fails, say so in one line and leave the folder link as the only way in.

   The previews CloudFront function routes any `<name>-pr-<n>` host, so this needed no bucket, distribution, certificate or DNS record. The bucket's `expire-previews` rule deletes everything after 60 days, so there is nothing to tear down. Delete `.pending-upload/` once the body reads back correctly.

   **On `AccessDenied`**, the grant in [`docs/aws-setup.md` §12.6](../../../docs/aws-setup.md) is not applied. Publish the staged files with `scripts/pr/publish-screenshots.sh <validation_dir>/visual-validation-<timestamp> <file>...`, never commit them: `scripts/check-no-media-in-docs.sh` refuses an image under `docs/`, because a merge keeps it in main's history. Have *Validation* link the folder as `https://github.com/<owner>/<repo>/tree/screenshots/<branch>/<folder>`, which carries no image extension, so the hook lets it through and GitHub shows each image. Say in one line that the upload was denied, so the next run does not rediscover it.
6. **Read it back.** Check what GitHub kept with `pnpm exec tsx scripts/pr/check-pr-body.ts --pr <pr_number>`, which reads the posted title and body through `gh api` instead of a file. GitHub deletes an angle-bracket placeholder even inside a code span, which is why the checker refuses one — see [`docs/knowledge/github-mcp-pr-body-sanitizer.md`](../../../docs/knowledge/github-mcp-pr-body-sanitizer.md) for what else is confirmed to survive the round trip.

7. **Subscribe, then stop.** One call to `subscribe_pr_activity`, with the `number` the create call answered and so never in the same response as it, and end the turn. See *Watching the pull request afterwards*. A subagent skips the call and hands the URL back: its caller is the session that waits, and on PR #231 a subagent told not to subscribe followed this step instead.

## Watching the pull request afterwards

**Never schedule a recurring check on a pull request.** No cron, no routine, no `send_later` check-in, no self-re-arming reminder, whatever the harness guidance of the day suggests. The subscription is the mechanism: CI results, reviews, comments and merge-state changes arrive on their own and wake the session. A timer adds nothing on top and costs a wake-up, a round of tool calls and a line in the operator's chat each time it fires; on PR #99 an hourly re-check fired eight times to report the same nine green checks. CLAUDE.md carries the general rule in *Don'ts*.

Act on CI results and the merge state. Skip every review thread and comment, bots included, except those written by the operator's login, `hugoleborso`.

Once the pull request is open and green: say once that it waits on its reviewers, and end the turn — that is how a session waits. Act when an event arrives, because a red check, a conflict or a comment from the operator is work then. The one thing a subscription misses is an event GitHub never sends, such as a workflow that was never triggered; look for that once, when something else wakes the session.

## The reply that reports the pull request

Name the changed screen by its full preview URL and the path to it in the app, and say what data it needs to appear. On PR #509 the operator asked « Elle est où la page ??? » on the day he needed it, because the reply linked only the pull request and the screen stayed hidden until a list was filled.

## After the merge

The session that shipped the feature first decides whether a kaizen sweep is worth running. When it is, it runs the sweep itself or hands it to a new conversation, by its context size. Both rules are in `/after-task-kaizen` *When to invoke*. When the operator names where to run it, it runs there without asking again. The merge reply carries two follow-ups, and says so when either is not needed.

1. **`shared-deploy`.** If the merge changed `infra/shared/test/unit/__snapshots__/borso-shared.template.json`, ask the operator to dispatch it.
2. **The kaizen task**, when it goes to a new conversation. Start it in the merge reply without asking, once `merged` is `true` on the pull request. Started before the merge landed, it timed out after 60 s on PR #228. Use whatever tool this session holds for opening a new session or queueing a task: the set changes between sessions, so read your own tools rather than reaching for a name you remember. Whichever it is, it starts a new conversation. Its prompt stands alone and names:
   - the merged pull request, as `owner/repo#N` with its URL;
   - the instruction to run the after-task-kaizen skill on that pull request, in words: `create_session` refuses a prompt that opens with `/`.

   Nothing else. The skill holds its own steps, so a step or a lesson restated here is a second copy the operator has to read twice.

   Before starting it, seed its branch, because only this session can read its own transcript. Create `claude/lessons-from-pr-<N>` from `origin/main`, write the output of `pnpm exec tsx scripts/kaizen/operator-messages.ts` to `docs/features/meta/lessons-from-pr-<N>/operator-messages.md`, commit it with any friction you logged after the merge, and push. Start the new session on that branch (`source_revision`). Never send the messages by `send_message`: they ask for the merge, and `no-relayed-merge-clearance` refuses that.

   Title it `Kaizen sweep for PR #N`. When the session holds no such tool, give the operator the same prompt to paste into a new session. Then unsubscribe from the pull request and end the turn.

## What the budget leaves out

Gate results, a file-by-file changelog, a rationale the ADR already carries, and a narration of the work. CI check runs are the source for the first, the diff for the second, the ADR for the third. Writing any of them here creates a second copy that drifts.
