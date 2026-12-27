# What the operator asked and corrected around PR #623

Restated in engineering words, with no quote, because the repository is public. One transcript read, the one of the session that shipped PR #623. Times are UTC, on 2026-12-27.

## The feature

- An earlier kaizen page proposed a remedy for a board that resized. The operator refused it, and asked for tests that keep any element of the table from resizing.
- An earlier decision holds here. The whole CI stays under five minutes.
- 18:49: the go to merge.

## Questions put to the operator during the work

- Which of the 18 moves the table makes today are defects, and which are intended. He has a page with the pictures of each. No answer yet.
- Whether a session corrects the defects, or he does in his rework of the screens. No answer yet. No screen may change before it.

## Facts only that session holds

- The test was first written on a commit several days old and waited in a worktree while #610, #616 and #617 changed the same folder. It had to be adapted before it could be used.
- The first estimate of its cost, 60 to 90 s for the job, was inferred from this machine. On GitHub the walks took 112 s, 111 s and 86 s of test time, and the slower of two shards took 373 s.
- Four changes brought the slower shard to 214 s: two shards, the React that ships, frames drawn without waiting for a screen, and the shorter seat tests of #620.
- The guard on long test files judges the share of a file inside its shard. With the same files, two shards make it twice as strict. It failed once, on 21 % for a limit of 20 %.
- The brief of the agent asked for the whole browser suite three times, and a hook refuses that suite locally.
- In the subagent, the hook that asks for `/route` kept refusing after the skill had run, 29 times.
- `scripts/pr/deploy-fanout.ts` run with no operand never returned, and was stopped after more than two minutes.
