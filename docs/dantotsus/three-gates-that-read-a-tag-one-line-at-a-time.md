---
date: 2026-12-29
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#341'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/planted-defects.test.ts]
time-to-detect: 239 days
tags: [ci, gates, shell, testing]
zone: scripts
weak-point: gate-measures-nothing
recurs: [the-tooling-that-gates-everything-was-checked-by-nothing]
---

# Shell gates: 3 of 27 accept the defect they exist to refuse, instead of 0

## User impact

No page on `main` holds one of the three defects, so no user saw one. Each was
found by planting it, on 2026-12-29.

| Gate | Planted on a scratch copy | Seen | Expected |
| --- | --- | --- | --- |
| `check-non-module-scripts.sh` | a `<script src>` without `type="module"`, its `src` on the second line | exit 0 | the tag named, exit 1 |
| `check-viewport-follows-keyboard.sh` | a viewport without `interactive-widget`, `content` before `name` | exit 0 | the page named, exit 1 |
| `check-pwa-assets.sh` | a tab icon whose file is missing, `href` before `rel` | exit 0 | the icon named, exit 1 |

## Causal chain

- A page carrying the defect passes pre-commit and CI
  - The gate finds no tag to judge, and a gate with nothing to judge exits 0
    - Its pattern asks for the attributes in one order, or for the whole tag on one line
      - Its author wrote the pattern from the page in front of them, and ran the gate on a tree where it passes
        - 18 of the 27 `scripts/check-*.sh` had no test naming them, and nothing asked for one (measured, `grep` over `*.test.ts`)

The faulty line of the first one:

```bash
matches=$(/usr/bin/grep -rEn '<script[^>]+src=' apps/*/site
```

## Root cause of occurrence

*Thought a gate that is green on every page has read every page, actually it is
green the same way when it recognised no tag at all.*

`docs/knowledge/the-shell-gates-are-only-ever-run-where-they-pass.md` had said
it since before this entry: « the failure path is exercised never ». It asked
each author to plant the defect by hand, and nothing ran that again.

## Detection failure causes

- **Pre-commit and CI:** both run each gate on a tree where it is expected to pass.
- **Review:** a reviewer reads the pattern beside the page it was written from, where it matches.
- **The knowledge entry:** it named the class and called a harness « a bigger change than any single gate », so each sweep fixed one gate.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it: run every gate and expect exit 0 | ours, what CI does | finds none of the three |
| One test file per gate, by convention | ours, the 9 gates that had one | a new gate without one passes, which is how 18 had none |
| One table of planted defects, and a test that reads the folder | [ESLint's `RuleTester`](https://eslint.org/docs/latest/integrate/nodejs-api), where a rule's test takes `valid` and `invalid` code | finds the three, and refuses a gate with no row |

## Countermeasure

The three gates now read whole tags, whatever the lines and the order of the
attributes. All three stay green on the real tree.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

`scripts/planted-defects.test.ts` lists `scripts/check-*.sh` and fails for each
one with no planted defect. For every row it builds a scratch repository, runs
the gate on a clean tree and expects silence, plants the defect and expects the
gate to name it. It runs with the scripts' own tests, in CI, in about 10 s.

```diff
-  viewport=$(tr '\n' ' ' <"$page" | grep -oE '<meta[[:space:]]+name="viewport"[[:space:]]+content="[^"]*"' || true)
+  viewport=$(tr '\n' ' ' <"$page" | grep -oE '<meta[^>]*>' | grep -F 'name="viewport"' || true)
```

**Proof it can fail:** before the three fixes, 39 of its 42 tests passed and
these three failed. A gate it does not know fails it too.

**What it lets through:** a way of writing the defect that no row plants. A row
proves that way only.

**Similar instances:** all 27 `scripts/check-*.sh` have a row. The TypeScript
gates under `scripts/quality/` have their own suites, and the ESLint rules theirs.
