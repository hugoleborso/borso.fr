---
date: 2026-12-29
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#577'
fix-commits: [self]
eradication-kind: detection
eradication-paths: [scripts/hooks/agent-actions.core.ts, scripts/hooks/checks/hook-names-are-offered.core.ts, scripts/hooks/transcript.core.ts, scripts/hooks/check-settings.ts]
time-to-detect: 5 days
tags: [hooks, harness, gates, agents, meta]
zone: scripts/hooks/check.core.ts
weak-point: gate-measures-nothing
recurs: [the-kaizen-question-in-the-other-box, the-merge-whose-blast-radius-nobody-printed]
---

# Hooks: 4 waited for a tool no session had, instead of 0

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Hooks blind in the sessions of 24, 26 and 29 December | 4 in each (measured) | 0 |
| What the hook report said of `kaizen-sweep-is-seeded` | `0 never`, the line of a hook whose case never came (measured) | it waits for a tool nobody has |
| What the operator could have received | a question on a kaizen he ordered to start alone, or a mockup with too much text (inferred) | the hook acts |

No case was found where he received one because of this.

## Causal chain

- A hook does nothing on the call it guards. ACTUAL no trace, EXPECTED a refusal or a note
  - The matcher does not hold the name of the call. ACTUAL `^Artifact$`, EXPECTED `mcp__claude-artifacts__publish_files` too
    - The application gives one action several names. ACTUAL `mcp__ccd_turn__wrap_up` on the desktop, `WrapUp` in the cloud, EXPECTED by the author one name
      - ❌ `Check` lets an author declare what he guards only as names he types

        ```ts
        readonly tools: RegExp | null;
        ```

- Trigger: `hook.ts` at the end of a turn, on the transcript of 29 December, with the names of before `167d3ece2`.

A friction line of 26 December says `mockup-copy` fired on `publish_files`, which its pattern did not hold. That stays unexplained.

## Root cause of occurrence

*Thought a tool name is an identifier, like the name of a function. Actually it is a value the application gives to one session, and it changes with the device and the day.* (Machine)

The interface asked for a name, so an author who wanted to guard an action had to guess one. The same connector was `mcp__e4d33a42-21c5-4881-a43b-e92b1c9b4153__find_projects` on 24 December and `mcp__Sentry__find_projects` on the 26th (measured, `init` events).

The entry of 27 October had the first half, « a hook guards a tool shape ». Its repair compares two copies of the typed name, so the guess stayed.

## Detection failure causes

- **Tests:** each one calls the hook with the name its author typed.
- **`check-settings.ts`:** it compares the name in the hook with the name in `settings.json`, both typed by the same hand. It never reads the tools of a session.
- **`firings.ts report`:** `0 never` covered both « never needed » and « cannot be called ».
- **Claude Code:** it warns of nothing. [Its page](https://code.claude.com/docs/en/hooks) says a matcher like `mcp__memory` « is compared as an exact string and matches no tool », and leaves the reader to find out.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Keep the names added by `167d3ece2` | ours | the box is still blind on 26 December, and two tools that publish a page are unknown |
| Recognise a call by its content | ours | refused. `Artifact` took `file_path`, `publish_files` takes a list |
| Match only the last part of the name | ours | refused. `wrap_up` and `WrapUp` share none, and `mcp__Claude_Docs__guide` is not the design guide |
| Read the tools when the session starts | [Claude Code](https://code.claude.com/docs/en/hooks) | impossible. The input has no list, and the first one reached the transcript one second later (measured) |
| Declare actions, and compare their names with the tools offered at the end of a turn | ours | finds the four in the three sessions. **Chosen** |

## Countermeasure

`mockup-copy` reads what each publishing tool sends: the files, the page inside the call, or the text of the edits. `screens-shown` no longer counts an artifact made from a type as a page shown, because that call sends none.

## Eradication

A check declares an action, and `agent-actions.core.ts` alone knows its names. `check-settings.ts` refuses a name typed anywhere else under `scripts/hooks`. A server the application names by an id is read by the tool part of the name.

Once a session, at the end of a turn, `hook-names-are-offered` compares the names with the tools the transcript lists. A blind hook goes to the hook count. The agent is told for the actions every session has. An action a shell command can also do, such as a merge, is blind as soon as the session offers tools of its server and none of them has a known name. When the list cannot be read, it says so and records no success.

**Reference:** the commit adding this file.

```diff
-  tools: /^(Artifact|mcp__claude-artifacts__publish_files)$/u,
+  ...onActions('publish a page'),
```

The names of before `167d3ece2`, on the transcript of 29 December:

```text
[hook-names-are-offered] These hooks do nothing in this session, because none of its tools has a name they wait for:
- start a design: mockup-reads-visual-rules waits for Artifact
- publish a page: mockup-copy, screens-shown waits for Artifact
```

The box is not told, because the session of 26 December had none. The report prints it:

```text
0	blind on 2026-12-29, waits for a tool to end the turn	kaizen-sweep-is-seeded
```

The transcript with its tool rows renamed:

```text
[hook-names-are-offered] cannot read the tools of this session, so no one knows whether a hook waits for a name nobody has.
```

Reading the 14 MB transcript of 29 December takes 143 to 294 ms, median of 11 runs on a machine others were loading (measured). It happens once a session, then a marker file answers.

| Way | Run | Result |
| --- | --- | --- |
| The four hooks, with the names of before `167d3ece2` | `node scripts/hooks/hook.ts`, end of turn on the transcript of 29 December | refused |
| The same four, on 24 and 26 December | `node scripts/hooks/hook.ts`, end of turn on a transcript rebuilt from the `init` tool lists | refused |
| The tool rows of the transcript change shape | `node scripts/hooks/hook.ts`, end of turn with `prompt_snapshot` renamed | refused |
| A name typed in a check, `SendMessage` | `node scripts/hooks/check-settings.ts`, planted | refused |
| A name in the list that no matcher lets through, `edit_version` | `node scripts/hooks/check-settings.ts`, planted | refused |
| A long mockup through `publish_version` or `edit_version` | `node scripts/hooks/hook.ts`, before the call | refused |
| A server named by an id, `mcp__<uuid>__publish_files` | `node scripts/hooks/hook.ts`, before the call | refused |
| A pull request opened through a GitHub server named by an id | `node scripts/hooks/hook.ts`, before the call | refused |
| `mcp__github__merge_pr` offered beside `Bash`, in place of `merge_pull_request` | `scripts/hooks/checks/hook-names-are-offered.core.ts`, given that list of tools, on the hooks of this repository, 15 pairs of hook and action named | refused |
| finds a part of a name in | `scripts/hooks/agent-actions.core.test.ts`, with `endsWith('__send_message')`, `/publish_files$/` and `'create_session'` | refused |
| A session resumed on another day with other tools | `scripts/hooks/checks/hook-names-are-offered.core.ts`, run with the marker of the first day there. Reading again needs the 14 MB transcript at each turn, or a clock the hooks do not have | passes |
| The tools of a GitHub server named by an id, one of them renamed | `scripts/hooks/checks/hook-names-are-offered.core.ts`, given such tools, no hook named. Nothing in an id says GitHub | passes |
| The right name with a renamed field, `WrapUp` with its question outside `ask` | `node scripts/hooks/hook.ts`, before the call | passes |
| The same action by another tool, a file written with `mcp__github__push_files` | `node scripts/hooks/hook.ts`, before the call | passes |
| A value inside the call, the skill `x:visual-validation` in a subagent | `node scripts/hooks/hook.ts`, before the call | passes |
| A name in a permission rule, `@parent` denied for one sender out of three | `grep -c "SendMessage(" .claude/settings.json`, which finds 0 | passes |
| A name in a document, `mcp__github__*` in the knowledge entry on GitHub | `node scripts/hooks/check-settings.ts`, which exits 0 | passes |
| A new tool beside a known one, `publish_page` beside `publish_files` | `node scripts/hooks/hook.ts`, end of turn with both offered | passes |
| An end-of-turn box under a new name | `node scripts/hooks/hook.ts`, end of turn on 26 December, counted and not told | passes |
