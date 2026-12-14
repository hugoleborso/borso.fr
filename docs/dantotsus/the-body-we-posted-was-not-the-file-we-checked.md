---
date: 2026-12-14
introduced-at: conception
detected-at: local
severity: low
related-pr: '#498'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/pr/check-pr-body.ts, scripts/pr/pr-body.core.ts, scripts/hooks/checks/gh-pr-create.core.ts, scripts/hooks/pull-request-call.core.ts]
time-to-detect: weeks
tags: [harness, hooks, open-pr, agents, process]
zone: scripts/pr/check-pr-body.ts
recurs: none (first entry on the body file the post derives from the draft)
---

# The body we posted was not the file we checked

## User impact

No operator saw a wrong pull request. Agents lost a refused call and a retry
at the last step of almost every pull request. The `open-pr` hook refused the
post 12 times on 12 branches between 2026-12-01 and 2026-12-14 (measured:
`grep -rh "earlier call" docs/kaizen | wc -l`). Counting older inventories
too, the wall `pull-request-body-file-unread` this sweep added to
`docs/quality/working-conditions.md` files 15 lines from 14 agents.

| | Seen | Expected |
| --- | --- | --- |
| PR #498, 13:30 | `points at a missing path: kz-body.md` | the pull request opens |
| `lessons-from-pr-490` | `points at a missing path: .../pr/b2.md`, after `tail -n +3 $f > b2.md` | the pull request opens |
| 10 other branches | `the body field is a shell expansion, $S/body-post.md` and the like | the pull request opens |

## Causal chain

- The hook refused the call that posts the pull request.
  - The hook reads the body file before the command runs, and the file did not exist yet, or its path was a shell variable.
    - The command wrote the body file and posted it in one call. ← the faulty line is every one of the 12 commands
      - The file to post was not the file the agent had written and checked. `/open-pr` step 5 said: take the title from the `# ` line, run `check-pr-body.ts draft.md --render`, add the footer back, save that as a new file, post it.
        - `--render` existed because the draft held the title as a `# ` heading, which must not reach GitHub, and the footer, which it stripped and the step re-added. A derived file invites deriving and posting in the same breath (Method).

## Root cause of occurrence

*Thought the draft needed its title inside it so one file could be checked,
actually the hook can read the title from the call that posts it, so the
draft can be the body itself.*
**Method:** the flow made the posted body a transformation of the checked
draft. Each agent performed the transformation by hand, at the moment it
posted.

`.claude/skills/open-pr/SKILL.md` step 5, before this change: "Add the
attribution footer the harness requires to that output, save it as a file,
and post it with REST."

## Detection failure causes

- **Typing and linter:** a skill step carries no type.
- **Local validation:** the hook did catch every instance, which is why no
  bad body reached GitHub. It caught the symptom each time and named the fix
  as "write it in an earlier call", so agents retried and moved on.
- **CI:** the friction lines sat in 12 branch logs. The walls board filed
  them under the generic `hook:open-pr` row, beside every other refusal of
  that hook. Each sweep read only its
  own branch's log, so none saw more than one line (inferred from the
  sweep's step 1, which diffs only the merged branch's log).
- **Review:** each refusal cost one retry, too small to be noticed alone.

## Countermeasure

None was needed per pull request. Each agent rewrote the file in a separate
call and posted again.

## Eradication

**Type:** structural impossibility (level 1), by subtraction.

**Reference:** this commit. The file an agent writes is the file it posts.

- `check-pr-body.ts` loses `--render` and takes `<body.md> --title '<title>'`.
  It checks the body as posted, footer included, under the title it will be
  posted with.
- `pr-body.core.ts` loses `renderBody` and gains `validatePullRequest(title,
  body)`, which the checker and the hook share.
- The `open-pr` hook reads the title from `-f title=`, `--title`, `-t` or the
  MCP field, and checks it with the body. Before, it checked the body under a
  placeholder title, so the 72-character title limit held only when the draft
  was checked by hand.
- `/open-pr` and `/after-task-kaizen` templates lose their `# ` title line.

With nothing to derive, no step makes a second file between the check and the
post.

**Proof it can fail:**

```
$ pnpm exec tsx scripts/pr/check-pr-body.ts body.md --render
usage: pnpm exec tsx scripts/pr/check-pr-body.ts <body.md> --title '<title>'
exit=2
$ pnpm exec tsx scripts/pr/check-pr-body.ts body.md --title "word word ... (20 words)"
[pr-body] Title: 80 countable chars, limit 72
exit=1
```

`gh-pr-create.core.test.ts` *checks the title a pull request is posted with,
by REST and by porcelain* refuses a 20-word title on both forms.

**Similar instances:** `grep -rn "\-\-render\|draft\.md" .claude docs/standards scripts`
found only the two skills and the checker, all changed here.

Related: [a-pull-request-body-the-server-quietly-emptied](./a-pull-request-body-the-server-quietly-emptied.md),
whose hook this entry extends.
