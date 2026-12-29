---
date: 2026-12-29
introduced-at: conception
detected-at: local
severity: medium
related-pr: '#341'
fix-commits: [self]
eradication-kind: check
eradication-paths: [scripts/gates/runner.core.ts, scripts/gates/html-tags.utils.ts, scripts/gates/planted-defects.test.ts, .husky/pre-commit, .github/workflows/ci.yml]
time-to-detect: 239 days
tags: [ci, gates, shell, testing]
zone: scripts
weak-point: gate-measures-nothing
recurs: [the-tooling-that-gates-everything-was-checked-by-nothing]
---

# Gates: 24 of 27 print success on an empty repository, instead of 0

## User impact

No page on `main` holds one of these defects, so no user of an app saw one. The
person misled is the next author, who reads exit 0 as « read and correct ».

| | Seen | Expected |
| --- | --- | --- |
| The 27 gates on an empty repository | 24 exit 0, one printing « every manifest names icons that exist » (measured) | exit 1 |
| A plain `<script src>` written over two lines | exit 0 (measured) | the tag named, exit 1 |
| The same page once the reader was repaired, with an apostrophe in a value | exit 0 (measured) | the tag named, exit 1 |

## Causal chain

- A page with the defect passes the commit. ACTUAL exit 0, EXPECTED exit 1
  - The gate did not recognise the tag. ACTUAL no trace, EXPECTED « 1 tag not read »
    - The status that says « I found nothing » is thrown away. ACTUAL 50 `|| true` in 22 of 27 gates (measured), because `grep` answers 1 for « nothing found » and `set -e` would stop the script
      - « Nothing wrong » and « nothing recognised » then share one exit code. ACTUAL two values for three states
        - ❌ Each gate was a private script that had to return a list of defects. Nothing in that form asked what it had to judge, and each one read HTML with a grammar of its own

The line of defect, in `check-non-module-scripts.sh`:

```bash
matches=$(/usr/bin/grep -rEn '<script[^>]+src=' apps/*/site
```

- Trigger: `scripts/gates/planted-defects.test.ts`, *non-module-scripts refuses a repository where it recognises nothing*.

## Root cause of occurrence

*Thought a gate answers « is there a defect? », actually it answers « did I
recognise a defect? », and its exit code has no value for « I did not recognise
this ».* (Machine)

The pattern was the faulty line and the silence was the cause. A reader as bad
as the old ones, run under a runner that owns the list, refused the same three
pages as unreadable (measured on a prototype).

A second belief sits under it. A gate that reads a tag wrongly believes it has
read it, and no third exit code reports that. `type="text/javascript"
type="module"` was read in full and accepted, where a browser keeps the first.

## Detection failure causes

- **Tests:** a planted defect proves the spelling its author imagined. The first table, `gate-canaries.ts`, planted a script tag on one line on 2026-10-12, and the gate already had its hole.
- **The operator's cost:** that table held 131 planted defects, and its CI jobs took 176 s and 332 s per run. He removed it on 2026-10-29 (`c54e32da7`), so nothing planted a defect for two months.
- **The author:** the author of the viewport gate met the silence on 2026-11-15 and repaired his own script. No shared place existed to put the repair, and two other gates kept the hole 44 more days.
- **Pre-commit and CI:** both run the gates where they pass.
- **Review:** it reads the pattern beside the page that inspired it.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Repair the reader and plant the defects | ours, the first fix of this day | accepts the apostrophe tag, and 24 gates pass on an empty repository |
| Print a count in each gate | ours, the viewport gate | it counted its pages from its first day, and let its defect through |
| Read HTML with a real parser alone | [parse5](https://github.com/inikulin/parse5), which Vite uses | reads the five hard pages. Changes nothing for a gate that reads no HTML |
| One runner that owns the list of what to judge, with the parser inside | [TAP](https://testanything.org/tap-version-14-specification.html), on a test program that never says how many tests it runs: « A Harness must treat a TAP stream lacking a plan as a failed test. » | chosen. Refuses the empty repository and every page below but one |

## Countermeasure

The 27 shell gates became files of `scripts/gates/`, run in one Node process by
`run.ts`. The shell scripts, their `|| true` and `html-tags.pl` are deleted.
Old and new gates were run on the real tree, on an empty repository and on each
planted defect. No refusal was lost, and 35 were gained (measured, 119 pairs).
The knowledge gate still calls `scripts/knowledge-triggers.py`, whose compiler
the hook shares, from inside its `judge()`.

| Cost | Before | After |
| --- | --- | --- |
| The planted defects | 46 tests, 17.1 s | 92 tests, 3.2 s (measured) |
| All the gates on the whole tree, CPU | 8.1 s | 2.8 s (measured) |
| A commit of five files, CPU of the whole hook | 2.1 s | 1.8 s (measured, median of four) |

The October table cost 508 s of CI per run. This one costs the 3.2 s above, in
the job that already runs the tests of `scripts/`.

## Eradication

A gate writes `subjects()`, the list of what must be judged, with a wide and
simple net such as every `<script` of a page. It writes `judge()`, which
answers holds, broken, unreadable or not judged. The runner refuses an empty
list unless the gate writes why it may be empty, and refuses a judge that
crashes. It counts what was not judged apart, and refuses a run over the whole
tree that judged nothing unless the gate writes why. On a commit, a gate reads
the index.

**Reference:** the commit adding this file.

```diff
-matches=$(git ls-files -z 'apps/*/site/*.html' | xargs -0 scripts/html-tags.pl script |
-  { grep -F ' src="' || true; } | { grep -vF ' type="module"' || true; })
+    list(/^apps\/.+\.html?$/u).flatMap((page) =>
+      listTagMentions(read(page), 'script').map(({ line, attributes }) => ({
+  judge: ({ attributes }) => {
+    if (attributes === null) return declareUnreadable('a script tag no HTML parser finds here');
```

The runner, on an empty repository, then on two of the pages below:

```text
[non-module-scripts] the repository: UNREADABLE, the gate recognised nothing to judge, so it cannot answer. Repair what it lists, or give the gate a written reason in `mayBeEmpty`
[non-module-scripts] apps/x/site/index.html:1: the script /a.js lacks type="module"
[non-module-scripts] apps/x/site/index.html:1: UNREADABLE, a script tag no HTML parser finds here
```

| Way | Run | Result |
| --- | --- | --- |
| An empty repository | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| A script tag over two lines | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| An apostrophe in an unquoted value, `data-x=it's` | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| A quote its tag never closes | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| A script after an empty comment, which HTML closes at once | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| A script after another one whose text opens a comment | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| Two `type` attributes, of which a browser keeps the first | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| A page outside `site/`, or in `.htm` | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| A new page nobody staged yet | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| The migrations folder renamed, with a bad migration inside | `scripts/gates/run.ts migration-sql-dsql-compat`, planted | refused |
| A `VITE_` variable read by destructuring, or between brackets | `scripts/gates/run.ts frontend-env-vars`, planted | refused |
| A document nobody can open, or a pattern that does not compile | `scripts/gates/run.ts docs-state-no-moment`, planted | refused |
| a record edited in a folder whose name no one knows | `scripts/gates/planted-defects.test.ts`, with `validation/` renamed `reviews/` | refused |
| refuses the gate when it judges none of the whole tree | `scripts/gates/runner.core.test.ts` | refused |
| refuses a staged defect corrected on disk and not staged again | `scripts/gates/launch-gates.test.ts` | refused |
| finds no shell gate beside the runner, where nothing makes it plant a defect | `scripts/gates/planted-defects.test.ts`, and `scripts/check-*.sh` planted in the tree | refused |
| A knowledge entry staged with a defect, then corrected on disk | `scripts/gates/run.ts --staged knowledge-triggers`, planted. Its Python reader opens the files of the disk. CI reads the commit | passes |
| a recording in a format no one named | `scripts/gates/planted-defects.test.ts`, `a.mkv` under `docs/` | refused |
| A net that is too narrow, such as a script made with `createElement` | `scripts/gates/run.ts non-module-scripts`, planted | passes |
