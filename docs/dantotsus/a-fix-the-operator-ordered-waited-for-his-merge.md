---
date: 2026-12-19
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#495'
fix-commits: [self]
eradication-level: 5
eradication-paths: [CLAUDE.md]
time-to-detect: hours
tags: [process, merge, operator, agents, meta]
zone: CLAUDE.md
recurs: none (no earlier entry records a session waiting for a merge the operator had ordered, read by title in the output of ls docs/dantotsus)
---

# A fix the operator ordered waited for his merge

Status: decided. The operator picked the second option on 2026-12-20, and it ships in this pull request.

## User impact

The operator wrote "J'ai merge. Fix main" on 2026-12-19 at 15:28 UTC. The session had a green fix 17 minutes later and then waited for him.

| | Seen | Expected by the operator |
| --- | --- | --- |
| 15:35 | "Le correctif de `main` est dans la PR #529, à merger par toi une fois la CI verte" | the session merges it |
| 15:45 | "Elle n'attend plus que ton merge" | `main` green with no second message |
| 16:51, 66 minutes later | "Merge, pourquoi tu as besoin de moi ?" | no question to ask |
| 17:03 and 17:04 | "À ta question juste au-dessus." then "Oui, tu dois pas me demander." after the session asked whether to close the now empty PR #529 | the session closes its own empty pull request |

All quotes are measured in the session's transcript and in `docs/features/meta/lessons-from-pr-495/operator-messages.md`.

## Causal chain

- The operator came back after 66 minutes to a `main` he thought repaired, and had to ask why he was needed.
  - The session stopped at a green pull request and handed it to him.
    - CLAUDE.md says "Never merge to `main` unless the operator asked for that pull request", and the session read "Fix main" as an order to write the fix, not to merge PR #529, which did not exist when he wrote it.
      - The one standing exception names `kaizen` pull requests only.
        - The rule was written to stop a session deploying apps to production unseen. PR #529 changed the full suite's Stryker configuration and no app source (inferred from its title and from the fix PR #528 merged. Its file list holds only a friction log since `main` was merged in, and `scripts/pr/deploy-fanout.ts` was not run on it).

## Root cause of occurrence

*Thought "the operator asked for that pull request" means he named its number, because the rule guards a deploy. Actually he had ordered the outcome, a green `main`, and the pull request was only how the session chose to get there.* (Method)

The same reading made the session ask before closing PR #529, a pull request it had opened itself and that held nothing. CLAUDE.md lists "merge, delete, force-push, an external message" as irreversible. Closing a pull request is none of them, and it reopens with one click.

## Detection failure causes

- **CLAUDE.md:** the merge rule has no case for work the operator ordered in this conversation.
- **The session:** it wrote "à merger par toi" twice and did not ask the one closed question that would have settled it at 15:35.

## Countermeasure

Proposed, three options:

| Option | What the operator sees day to day | Cost |
| --- | --- | --- |
| A. The session merges any fix he ordered, once CI is green | He writes "Fix main" and `main` turns green with no second message | A fix that touches an app deploys it to production without a "merge" from him |
| B. The session merges an ordered fix alone only when it deploys no app (recommended) | Tooling and CI fixes merge by themselves, as kaizen pull requests do. A fix that changes an app still waits for his "merge" | One more sentence in CLAUDE.md's merge rule |
| C. Today's rule stays | Every fix waits for a "merge" from him, as on 2026-12-19 | The 66 minutes above, each time |

Closing a pull request the session opened itself, once it is empty or superseded, needs no option. It is reversible, and "Oui, tu dois pas me demander" already answers it.

## Eradication

The operator chose on 2026-12-20: the session merges a fix he ordered when it deploys no application, and a fix that changes an app still waits for his "merge". His words: "B oui c'est le flux normal".

CLAUDE.md's *Hard rules* now carry it beside the kaizen exception, on the test that exception already names, `scripts/pr/deploy-fanout.ts` printing no application. Level 5, because whether he "ordered" a fix is a meaning no gate reads. The hook `merge-deploys-prod` keeps refusing a merge that deploys without his word.
