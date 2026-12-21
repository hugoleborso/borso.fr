---
date: 2026-12-20
introduced-at: self-validation
detected-at: local
severity: medium
related-pr: '#513'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/check.core.ts, scripts/hooks/checks/no-swallowed-push.core.ts, scripts/hooks/checks/no-discarding-reset.core.ts, scripts/hooks/checks/no-broad-kill.core.ts]
time-to-detect: days
tags: [harness, hooks, auto-mode]
zone: scripts/hooks/check.core.ts
recurs: [a-rewritten-brief-the-harness-would-not-send]
---

# A Bash rewrite auto mode would not run

## User impact

The operator waited on commits and pushes that auto mode refused. Each refusal read as if the session were trying to escape review.

| | Seen | Expected |
| --- | --- | --- |
| 2026-12-19 15:32 UTC, PR #495's session | `git push --force-with-lease ... \| tail -4` refused: « Auto mode flagged this ... as written, and a hook then changed it, so nothing has reviewed what would run » (PR #495 sweep row 28, measured) | auto mode reviews the push as sent |
| 2026-12-19, PR #527's sweep | a `git reset --hard` that `no-discarding-reset` wrapped, refused the same way (PR #527 sweep row 10, measured) | the reset runs, or is refused for itself |
| 2026-12-20 09:15 UTC, PR #534's session | `git push ... 2>&1 \| grep -vE ...` refused as « Auto-Mode Bypass », while the operator wrote « Commit !!! » (this sweep's row 25, measured) | the push runs |

## Causal chain

- Auto mode refused a push or a reset the session wrote
  - Why? Auto mode reviews a call as written, and a hook then changed it
    - Why? `no-swallowed-push` returned `{ kind: 'rewrite', command: 'set -o pipefail; ...' }`, and `renderOutcome` sent it as `updatedInput`. `no-discarding-reset` and `no-broad-kill` did the same
      - Why? `Verdict` kept a `rewrite` kind after PR #513 removed the Agent rewrite
        - Why? PR #513's sweep saw a Bash rewrite run normally once and kept the kind for Bash. Its *Similar instances* listed both Bash users as safe

## Root cause of occurrence

*Thought a Bash rewrite is safe because Claude Code applies `updatedInput` to a command run in the hook's own environment. Actually auto mode refuses any call it flagged as written whenever a hook then changed it. A rewrite runs only when the original would have passed anyway.* (Method)

`a-rewritten-brief-the-harness-would-not-send.md` line 42: « The rewrite of a Bash command by `no-swallowed-push` ran normally in this sweep (measured). » The knowledge entry `the-auto-mode-classifier-refuses-guard-probes.md` measured the opposite on the same day, at 14:10 UTC: « A Bash rewrite meets the same refusal whenever auto mode flags the original ».

## Detection failure causes

- **Typing:** `Verdict` allowed `rewrite`, so every Bash check could use it.
- **Local validation:** each check's test asserted the rewritten command, never that Claude Code ran it under auto mode.
- **PR #513's sweep:** it read one Bash rewrite that passed as proof, and the knowledge entry's contrary measurement became advice ("send the push alone, with no pipe") instead of a change to the type.

## Countermeasure

Each of the three checks refuses and quotes the exact command to send instead, which passes the same check. `no-discarding-reset` passes a discard that already follows its save into the patch file. Verified with `pnpm exec vitest run scripts/hooks` (711 tests pass), 100% coverage and 100% mutation score on the four files (370 killed, 0 survived), and a live run of `scripts/hooks/hook.ts`, below.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the commit adding this file.

```diff
   | { readonly kind: 'context'; readonly text: string }
-  | {
-      readonly kind: 'rewrite';
-      readonly command: string;
-      readonly text: string;
-    }
   | { readonly kind: 'block'; readonly reason: string };
```

`renderOutcome` no longer builds `updatedInput`, so no `PreToolUse` check can change a call. Non-test code shrank by 9 lines (+43, -52).

**Proof it can fail:** a planted `return { kind: 'rewrite', command: 'x', text: 'y' }` in `no-swallowed-push.core.ts` fails `tsc -p tsconfig.json --noEmit` with `error TS2322: Type '"rewrite"' is not assignable to type '"block" | "context" | "pass" | "refuse"'`, reverted. Fed `git push -u origin x 2>&1 | tail -4`, `scripts/hooks/hook.ts` exits 2 with `Send this instead:` and `set -o pipefail; git push -u origin x 2>&1 | tail -4`.

**Similar instances:** `grep -rn "updatedInput" scripts/hooks` finds none left.
