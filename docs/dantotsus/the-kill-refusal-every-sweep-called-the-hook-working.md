---
date: 2026-12-19
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#526'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/no-broad-kill.core.ts]
time-to-detect: months
tags: [hooks, kaizen]
zone: scripts/hooks/checks/no-broad-kill.core.ts
recurs: [broad-pkill-killed-another-agents-measurement, a-guard-that-refused-what-it-could-repair]
---

# The kill refusal every sweep called the hook working

## User impact

Every session that stopped its own probe server lost a call to a refusal and
retried by hand. `pkill` or `no-broad-kill` appears in 57 inventories under
`docs/features/meta/lessons-from-pr-*/` (`grep -il "pkill\|no-broad-kill"`,
this session), and 20 friction-log lines name the refusal (`grep -rh
no-broad-kill docs/kaizen`). Twelve of those 20 kills named a port, such as
`pkill -f "vite --port 5190 --strictPort"` or `pkill -f "http.server 5391"`.

## Causal chain

- The PR #526 sweep ran `pkill -f "http.server 5391"` to stop the probe page
  it had started in the same call, and the hook refused it.
  - `no-broad-kill` refused every `pkill`, because a name pattern can match
    another agent's process.
    - A pattern that names a port matches the one process listening on it,
      and the hook could not tell that pattern from `pkill -f vite`.
      ← `refuseNameKill` was the only verdict for a name kill
      - PR #250's sweep wrote that the refusal "cannot be repaired, because
        the hook cannot know which process the caller started"
        (`a-guard-that-refused-what-it-could-repair`, *Similar instances*).

## Root cause of occurrence

*Thought a name kill could only be refused, actually a kill whose pattern
names a port already names its target.* The port is the handle the caller
chose. The process listening on it is exactly one process.

## Detection failure causes

- **Kaizen:** the PR #525 sweep, written by the same session that hit it,
  decided "no-op: the refusal message already carries the fix" (row 14). The
  skill forbids "the hook worked" as a no-op reason. 56 earlier sweeps saw the
  refusal and left it.

## Countermeasure

A `pkill`, `killall` or `pgrep | xargs kill` whose pattern names a port
(`--port N`, `http.server N`, `localhost:N`, `127.0.0.1:N`) is rewritten into
`kill $(lsof -t -iTCP:N -sTCP:LISTEN)`, with "nothing listens on port N" when
nothing does. Every other name kill is still refused.

## Eradication

**Type:** structural impossibility (level 1) for a kill that names a port.
There is no refusal left to hit, and the kill reaches no process but the
listener.

**Proof it can fail:** before the change, the hook refused
`pkill -f "http.server 5391"` (friction log of PR #526, 09:33). After it,
`node scripts/hooks/hook.ts` on that call printed the rewrite, and running it
stopped a server on port 5392 (`lsof` printed its pid before and nothing
after, this session). `no-broad-kill.core.test.ts`: 23 tests, 100% coverage,
mutation score 100 (43 killed, `scripts/mutate-changed.sh`).

**Rejected:** scoping every `pkill` to the caller's session with `pkill -s 0`.
Each Bash call is its own session (`ps -o sid=` on two calls, this session),
so a server started by an earlier call would never match and the kill would
pass silently. Most refused kills stop a server from an earlier call.

**Library:** none. The role is "stop the process bound to a port", which
`lsof` already does.

**Similar instances:** the eight refused kills without a port, such as
`pkill -f "phone.sh touch"` and `pkill -f "grep -rln screens-shown"`, keep the
refusal. Their handle is `TaskStop` or the pid the caller started.
