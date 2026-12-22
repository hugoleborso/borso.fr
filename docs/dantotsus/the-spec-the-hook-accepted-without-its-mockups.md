---
date: 2026-12-20
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#536'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/mockup-before-new-screen.core.ts, scripts/hooks/hook-events.ts]
time-to-detect: hours
tags: [talos, process, hooks, frontend, skill]
zone: scripts/hooks/checks/agent-after-route.core.ts
recurs: [the-deadline-that-skipped-the-mockups, the-hook-that-watched-only-the-agents]
---

# The spec the hook accepted without its mockups

## User impact

The operator saw the Apprentissages screen only once it was built, in a place
he could not use, and the screen was moved and rebuilt.

| | Seen | Expected |
| --- | --- | --- |
| 17:30 | « les écrans que tu montres, ils sont au mauvais endroit. D'en parler à Talos, c'est pas possible. » | the placement settled on a mockup |
| 17:43 | « je voulais valider les maquettes avant que tu développes » | mockups before code |
| 17:50 | Mockups shown after the code. He picked direction A and added « il faut qu'ils soient aussi clairs [sur] ce qui va se passer ensuite » | that question asked during the spec |
| Commits | `7c66a5326` built a standalone screen. `825b163aa` moved it into Décider. `ef18e7369` added the « Ensuite » box from direction A | one build, from the chosen mockup |
| Visual validation | four runs, three FAIL, on layout defects of a screen drawn by the implementer (reports `visual-validation-2026-12-20-1812` to `-1833`) | one run |

## Causal chain

- The screen was built in the wrong place and rebuilt.
  - Code came before any mockup.
    - The session ran `/route` and `/specification`, so its branch added a
      `spec.md`, and `agent-after-route` let every edit through.
      - The hook passes on `hasRunFramingSkill || hasBranchAddedSpec`. Neither
        says the operator saw a screen.
        - "Mockups before code" lives only in prose: the hook's refusal line "A
          Tier 2 feature shows the operator mockups and a spec before any
          code", which a passing hook never prints, and the spec template's
          optional "Embed mockups".

## Root cause of occurrence

*Thought a spec stands for the mockups, actually `/specification` never asks
for one, and the hook that PR #410 and PR #417 built for the mockups checks
only that a spec exists.* (Method)

`/specification`'s steps are: copy the template, confront five perspectives,
walk the 13 steps, re-read, keep it short. None draws a screen. The two earlier
entries each closed a door the session had walked through. This session came
through the one they left open, a ratified spec with no screen.

## Detection failure causes

- **Hooks:** `agent-after-route` passed, since a spec existed.
- **Validators:** the visual validator checks the built screen against the
  spec, so it found layout defects and could not find a misplaced feature
  the spec itself placed.

## Countermeasure

The operator picks one. Each changes when he is asked, so it is his call.

| Option | What the operator sees day to day | Cost |
| --- | --- | --- |
| A. `agent-after-route` also refuses the first edit under `apps/*/site/` until the branch's `spec.md` links a design artifact | every feature that changes a screen shows him mockups, once, before any code. API-only work and a Tier 0 fix are unchanged | one more condition in an existing check, and a `Mockups:` line in the spec template |
| B. As A, only when the branch adds a new route or a new organism | mockups for a new screen, none for a change inside one | as A, plus deciding what counts as new |
| C. No change | a session can again build a screen he has not seen | none |

Recommendation: A. It is the cheapest condition the hook can read, and the
third recurrence shows prose does not hold.

On 2026-12-21 the operator answered « mockups often, not everytime », which
is B: a new screen gets mockups, a change inside one does not. A new screen is
a file the branch adds under `apps/*/site/src/routes/`, test files aside,
which is where `LearningsPage.tsx` landed on PR #536.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this entry's eradication.

```diff
+    const screen = listBranchAddedFiles(world, ROUTES).find((path) => !TEST_FILE.test(path));
+    if (screen === undefined) return PASS;
+    const hasMockup = listBranchAddedFiles(world, ADDED_SPEC_PATTERN).some((spec) =>
+      MOCKUP_LINK.test(String(world.readText(`${world.projectDirectory}/${spec}`))),
+    );
```

A spec links a mockup with a `claude.ai/artifact/` URL or a markdown link to
an `.html` file beside it.

**Proof it can fail:** fed a PostToolUse call, with an untracked
`apps/talos/site/src/routes/ProbeMockupGate.tsx` and no spec,
`scripts/hooks/hook.ts` exited 2 with `[mockup-before-new-screen] A new screen
starts from a mockup`. The first version passed that probe, because the
pathspec `apps/*/site/src/routes/` matches no file. Mutation score 100 %.

**Similar instances:** `grep -l 'mockup' docs/features/meta/lessons-from-pr-*/inventory.md | xargs grep -lE 'skipped-the-mockups|watched-only-the-agents'`
lists the sweeps of PR #410, PR #413 and PR #417, which met the same friction.
