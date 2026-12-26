---
name: open-pr
description: Write a pull request title and body that fit a fixed budget, then post them and publish the validation screenshots. Use on "/open-pr", "open a PR", "create a pull request", or when a pull request body needs rewriting. Drafts from `template.md`, checks with `scripts/pr/check-pr-body.ts`, then posts.
allowed-tools: Bash(node --import ${CLAUDE_PROJECT_DIR}/scripts/typescript-resolve.mjs ${CLAUDE_PROJECT_DIR}/scripts/pr/check-pr-body.ts --help)
---

# Open-PR skill

A pull request body is an index, not a report. Depth lives in the tree the body links to: the ADR for a decision, `docs/features/<app>/<slug>/` for the walk that produced it, `docs/dantotsus/` for a trap found on the way. Gate results, a file-by-file changelog, a rationale the ADR carries and a narration of the work stay out, because each would be a second copy that drifts from CI, the diff or the ADR.

The budget, as `scripts/pr/check-pr-body.ts` holds it today:

!`node --import ${CLAUDE_PROJECT_DIR}/scripts/typescript-resolve.mjs ${CLAUDE_PROJECT_DIR}/scripts/pr/check-pr-body.ts --help`

## Steps

1. **Write the body file you will post.** Copy [`template.md`](./template.md) to the scratchpad as `body.md`, fill it, and end it with the attribution lines the session's reminder gives. Every section is optional, and an absent one says there was nothing. The title lives only in the call's `title` field.
2. **Fill it from the tree, not from memory.**
   - **Decisions**: one row per ADR that a commit on the branch, a comment the diff touches or the plan references, linked from the ADR cell. A decision with no ADR keeps an empty ADR cell and a line in *Notable* saying so.
   - **Flow**: the path the change added or moved, drawn from the diff.
   - **Validation**: what was run and what came back, such as suites, a browser pass or a live API call. On a `PASS_EXCEPT_UNVERIFIABLE` verdict, each unverifiable row gets its own `### Gap: <what>` block with the assertion verbatim, the one-line reason and the report path. A row a test closed after the report is no gap, so name it and its test under *What was checked*.
   - **Before merge**: the one command the operator runs before merging because the session lacks the rights, and what stays broken until he does. He never tests a preview, so a manual or device check is a gap under *Validation*.
   - **Notable**: what a reviewer would otherwise find only by reading the diff.
3. **Check it** with `pnpm exec tsx scripts/pr/check-pr-body.ts body.md --title '<title>'`, and fix every violation it names. The hooks run the same check on the call that posts, and refuse what the GitHub server would strip from the body, such as a `<details>` toggle or an image.
4. **Post it** with REST, passing the same file. The hooks read the body before the command runs, so its path is literal and the file already exists.

   ```sh
   gh api repos/{owner}/{repo}/pulls -X POST -f head=<branch> -f base=main -f title='<title>' -F body=@body.md
   gh api repos/{owner}/{repo}/pulls/<pr_number> -X PATCH -F body=@body.md
   ```

5. **Publish the pending screenshots, now that the number exists.** Each visual run left its screenshots and recordings in a folder `<validation_dir>/.pending-upload/<timestamp>/`, uncommitted. Run `scripts/pr/publish-screenshots.sh --pr <pr_number> <folder>` for each one, and link the last. It prints the folder URL, on the orphan branch when the upload is refused, and says what is left to do. Under *Validation*, name the *Screenshots* comment and link that URL, never a file:

   ```markdown
   ### What was checked

   Nine assertions at 375 px and 1280 px, all PASS. Shown in the Screenshots comment; [folder](https://screenshots-pr-<pr_number>.preview.borso.fr/<timestamp>/).
   ```

   Leave the report alone. It keeps the literal `<n>` it was written with, because a dated report is append-only.
6. **Read it back** with `pnpm exec tsx scripts/pr/check-pr-body.ts --pr <pr_number>`, which checks what GitHub kept. [`docs/knowledge/github-mcp-pr-body-sanitizer.md`](../../../docs/knowledge/github-mcp-pr-body-sanitizer.md) lists what survives the round trip.
7. **Subscribe, then stop.** One call to `subscribe_pr_activity` with the number the create call answered, then end the turn. A subagent skips the call and hands the URL back, because its caller is the session that waits.

## Waiting on the pull request

Once it is open and green, say once that it waits on its reviewers and end the turn. The subscription wakes the session on CI results, reviews, comments and merge-state changes, and each one is work then. It misses only an event GitHub never sends, such as a workflow that was never triggered. Look for that once, when something else wakes the session.

## The reply that reports the pull request

Name the changed screen by its preview URL, its path in the app and the data it needs to appear. On PR #509 the reply linked only the pull request, and the operator asked « Elle est où la page ??? ».
