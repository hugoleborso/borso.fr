---
summary: 'list_events costs context, not money: a page under about 50k characters lands inline, a `user` event carries every tool result so `kinds` does not keep a page small, and a hook-heavy session is thousands of pages. Measure a session with `get_session` first, and parse a spilled page for typed text.'
triggers:
  output:
    - 'has_more.{0,3}:(true|false),.{0,3}first_id'
    - 'list_events-[a-z0-9]+\.txt'
---

# Reading another session's transcript with `list_events`

Six friction lines from four agents on PR #224 (`transcript-timing`,
`transcript-fetch`, `fetch-mcp-kaizens`, `pragma-ux-recent`) hit the same tool.
These are their observations, not re-measured since.

## Start from `get_session`, not the transcript

`get_session` on a finished session returns `external_metadata.usage`, with
`cost_usd`, `cache_read_tokens`, `cache_write_tokens`, `input_tokens` and
`output_tokens`, plus `context_usage.used_tokens`. Measured on
`session_01K69KnFMwexFAkg7bqDpDTu`, 2026-10-29. That answers what a session
cost in one call. Reach for `list_events` only for a per-call question.

Read it once the session is archived. On a running session that was resumed,
`usage` looked like the latest resume only: on `session_01K69KnC3z5ZgBCLywzoUmpj`
in worker epoch 4, `cache_write_tokens` and `context_usage.used_tokens` were
both 281,772, with $8.85 of cost for a session that had already done a full
sweep (inferred, 2026-10-29).

## What a page costs

- A page reads at most 100 events, whatever the `kinds` filter. The filter runs
  after the page is read, so a filtered page can hold fewer events or none,
  with `has_more` still true.
- The last page carries no `has_more` key at all, rather than `has_more: false`.
  Stop paging when the key is missing (measured on PR #431's sweep,
  `session_01K69KnDEzePECbzfSX8dY9w`).
- A page under about 50k characters comes back inline, into the calling
  agent's context. A larger one spills to a file. A `kinds` filter does not
  keep a page small. A tool result is a `user` event, so on the sweep of
  PR #310 `kinds: [user]` spilled 74,812 characters and `[user, assistant]`
  239,330, for 100 events each (measured, `session_01K69KnDzbVY3yxgGHEWuPgJ`).
- A hook-heavy session writes about 100 events per 40 to 90 s. A multi-day
  session is thousands of pages, too many for one agent run. Only a 1.5 h
  session was fetched whole.
- `pragma-ux-recent` saw `kinds: [assistant, user]` return empty data on every
  page of `session_01Leu3Yhimw9wioFyRfsVdKa`, although unfiltered pages of the
  same session held assistant and user events. Do not conclude "no messages"
  from a filtered read. Check one unfiltered page.
- A session's subagents write into the same stream. An event whose
  `parent_tool_use_id` is set belongs to a subagent, so filter on it before
  counting the session's own Skill or Agent calls (PR #417's sweep).
- Transcripts carry no system reminder and no `CLAUDE.md` text, so the
  harness's share of a call's context cannot be read from them.

## Finding what the operator typed

Do not page `list_events` for it. On PR #493's sweep, paging a four-day
session from outside reached back two hours in 16 pages (measured).
`scripts/kaizen/operator-messages.ts` reads the transcript file of the session
it runs in, `~/.claude/projects/*/<CLAUDE_CODE_SESSION_ID>.jsonl`, and prints
the operator's typed messages, answers to questions and artifact comments,
with their times. Only that session holds the file. So a sweep that runs in
the shipping session runs the script itself. A shipping session that hands
the sweep to a new session commits the output to the sweep branch first, and
the `kaizen-sweep-is-seeded` hook refuses the `create_session` until it has.
Never ask for it by message.

When neither happened, as on PR #513 and PR #532, paging from outside is the
only route. On PR #532 the operator merged on GitHub, so the merge hook that
carried the seeding step never fired. One agent paged 42 pages of
`kinds: [user]`, each covering 2 to 8 minutes of a session with parallel
subagents, and stopped for context at 251k tokens with 2.5 hours unread
(measured). Seven pages came back inline at about 20k tokens each.
That session ran 70 minutes. Its 12 unfiltered pages each spilled to a file of
160k to 1.3M characters, and one subagent spent about 120k tokens reading them
(measured on PR #513's sweep). Delegate it to one `Explore` subagent, and skip
every event with `isSynthetic: true`: skill bodies, Stop hook feedback and the
compaction summary carry it, and look typed otherwise.

The seed holds one session's messages. When the commits' `Claude-Session`
trailers name a second session, read that one from outside for the window of
the pull request. On PR #535 the shipping session of PR #532 tried the merge,
merged `main` and deleted a stack on the sweep's branch, and three pages of
`kinds: [user, assistant]` covered 90 minutes of it (measured). A button tap
on a `WrapUp` choice arrives as a `user` event with `text_not_typed: true`.

A spilled page opens with an `<other-session>` wrapper line, so `json.load`
fails at its first character. Seek the first `{"ccr"` and decode from there
(measured, PR #535's sweep). A spill also fires the output triggers of
`docs/knowledge/` entries that the other session's own commands matched.

In that file a typed message is a `user` line whose `message.content` is a
string or text blocks. A line with `isMeta` (skill bodies, hook feedback) or
`clientPlatform: claude_code_mcp_seed` (a seeded prompt) is not the
operator's. An answer to `AskUserQuestion` is a `tool_result` that starts
with "The user answered:" or "Your questions have been answered:".

## Two agents, one prompt

Two fetch agents given identical prompts both matched a saver script keyed on
"the transcript holding my prompt", and one saved the other's file. Give each
agent a distinct label in its prompt and key on that.

## Related

- [`../quality/feature-cost.md`](../quality/feature-cost.md) holds the targets
  these measurements feed.
