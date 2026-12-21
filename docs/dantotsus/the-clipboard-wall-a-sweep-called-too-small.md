---
date: 2026-12-18
introduced-at: code-review
detected-at: qa
severity: low
related-pr: '#525'
fix-commits: [self]
eradication-level: 5
eradication-paths: [docs/knowledge/agent-browser-cli-quirks.md]
time-to-detect: days
tags: [agent-browser, kaizen, meta, validation]
zone: docs/features/meta/lessons-from-pr-493/inventory.md
recurs: none (the first entry on a kaizen no-op that came back)
---

# The clipboard wall a sweep called too small

## User impact

The visual validator of PR #525 could not read what the *Copy the channels*
button put on the clipboard.

| | Seen | Expected |
| --- | --- | --- |
| `agent-browser clipboard read` and `write` on `http://localhost:5174` | `NotAllowedError`, read and write permission denied (friction log, 18:40) | the copied text |
| How the validator checked the copy | it wrapped `navigator.clipboard.writeText` with `eval` to record the argument | the browser's own clipboard, which also proves the write was accepted |
| The same wall before | PR #493's validator hit it, and its sweep logged row 44 | no second hit |

## Causal chain

- The validator of PR #525 hit a clipboard refusal and found its own way round.
  - Nothing printed a working recipe when `NotAllowedError` appeared.
    - The sweep of PR #493 decided row 44 was `no-op: one validator once, and
      stubbing navigator.clipboard.writeText checked the copy buttons`
      (`docs/features/meta/lessons-from-pr-493/inventory.md`, row 44).
      - That sweep read the stub as the fix. The stub is the workaround each
        validator rebuilds, so the next copy button paid it again.

## Root cause of occurrence

*Thought a friction one agent met once is too small to record, actually the
cost repeats at every copy button a validator checks, and Pragma ships one per
feature that exports text.* `/after-task-kaizen` says "A friction an earlier
sweep already saw is a defect of that sweep's decision"
(`.claude/skills/after-task-kaizen/SKILL.md`, *Decision*).

## Detection failure causes

- **Kaizen:** the no-op of PR #493 rested on "the stub worked", which is the
  form of "the hook worked" the skill now refuses.
- **Knowledge triggers:** no entry matched `permission denied`, so the hook
  stayed silent at the moment the validator saw it.

## Countermeasure

The grant that makes the real clipboard work was measured on 2026-12-18. Sent
over CDP with the page's origin, `Browser.grantPermissions` with
`clipboardReadWrite` lets `clipboard write` then `clipboard read` return the
text, while its CDP session stays open. A grant from a process that exits at
once is gone by the next command. A copy button clicked by the validator
writes without any grant, because the click is a user gesture, so only reading
the text back needs it (`visual-validator`, PR #525 sweep).

## Eradication

**Type:** triggered knowledge entry (level 5, knowledge).

Rungs 1 to 4 do not apply. The refusal is Chromium's default for a headless
page, and agent-browser has no flag that grants it (`agent-browser --help`
lists `clipboard <op>` and no permission option, read 2026-12-18).

`docs/knowledge/agent-browser-cli-quirks.md` gains *The clipboard refuses
until a CDP grant is held open*, and its `output` triggers gain
`(Write|Read) permission denied`. The next validator who sees the refusal gets
the recipe printed at that moment.

Similar instances: `grep -il clipboard docs/features/meta/lessons-from-pr-*/inventory.md`
finds rows in PRs #149 (a different clipboard, iOS) and #493 (this one).
