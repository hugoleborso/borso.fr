---
date: 2026-12-08
introduced-at: conception
detected-at: operator-deploy
severity: medium
related-pr: '#464'
fix-commits: none (analysis mode, the rule changes when the operator is asked, so it waits for his answer)
eradication-level: 5
eradication-paths: [docs/dantotsus/a-build-order-in-a-seed-prompt-became-five-pull-requests.md]
time-to-detect: days
tags: [meta, process, agents, claude-md]
zone: CLAUDE.md
recurs: none (the first entry on a scope set by a session that launched another)
---

# A build order in a seed prompt became five pull requests

## User impact

The operator asked for the Talos redesign and got its first fifth. PR #464
shipped the home and the todo only. At 08:34 UTC on 2026-12-08, after the
merge, he wrote that he expected everything built at once and had never
asked for a split (his message, read from the shipping session's transcript
this session).

| | Seen | Expected |
| --- | --- | --- |
| After « Oui, lance la construction » | Lot 1 of 5 built, validated and merged, lots 2 to 5 started after the merge | The whole redesign in one go |

## Causal chain

- The shipping session built lot 1 alone.
  - Its seed prompt said "construire par lots dans cet ordre (…), une PR par
    lot". The session read it as the operator's scope. It was marked as not
    typed, and came from `create_session` in the talos session « Améliroer
    talos » (`get_session` origin `claude_code_mcp_seed`, parent session
    `session_01K69KnD9RXFPQCNRP76Xwvp`).
    - The talos session wrote that order itself at 12:21 UTC on 2026-12-07,
      ending with « Ok pour ce plan ? ». The operator never answered it. His
      « Oui, lance la construction » at 15:28 answered a question about the
      home mockup. None of his messages before the seed mentions lots or
      several pull requests (all read this session).
      - Its skills `construire-outil/SKILL.md` and `BORSO-FR.md` say
        « Construire petit » and « La session ouvre la PR », one PR. Nothing
        it read asks for a split, so the split is its own inference. **Man.**
  - Nothing in this repository tells a session that a seed written by
    another session carries that session's plan, not the operator's words.
    CLAUDE.md's first principle restates the goal, and the session restated
    lot 1 as the goal. **Method.**

## Root cause of occurrence

*Thought the seed prompt stated the operator's scope, actually it stated the
launching session's own unconfirmed plan, and a split, order or scope in it
had never been put to him.* **Method.**

## Detection failure causes

- **Questions to the operator:** the shipping session asked three closed
  questions on lot 1's screens, and none on the split, because it took the
  split as given.
- **PR body:** "Lot 1 of the PWA redesign" was the first line of PR #464, and
  the operator merged it from his phone without reading it as a scope
  decision.

## Countermeasure

The shipping session started lots 2 to 5 at once after his message.

## Eradication

**Type:** none yet (level 5), analysis mode. The rule changes what a session
builds and when the operator is asked, so it is his call. The question is in
the sweep's pull request. Each option names the line that would ship in
CLAUDE.md under *Feature flow*.

- **One pull request for the whole ask** (recommended): "Build the whole ask
  in one pull request. Split it only when the operator's own words ask for
  it, never on a plan a seed prompt carries." He would see one PR per ask,
  bigger, and no question about scope.
- **Ask once**: "A split, an order or a scope in a seed prompt from another
  session is a question for the operator, asked with the restated goal." He
  would answer one more question at the start of each launched session.

The talos repository's `construire-outil` skill is where the seed is
written. It is outside this repository, so its fix goes to the session that
owns it.
