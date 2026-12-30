---
date: 2026-12-29
introduced-at: conception
detected-at: review
severity: high
related-pr: '#40'
fix-commits: [self]
eradication-kind: removed
eradication-paths: [lint-rules/decisions.js, lint-rules/conditions-live-in-pure-functions.js, .oxlintrc.json, apps/last-loop-lepin/site/src/components/organisms/PunchPanel.tsx]
time-to-detect: 143 days
tags: [purity, testing, react, lint-rules, blueprints, mutation]
zone: lint-rules/decisions.js
weak-point: gate-measures-nothing
recurs: [purity-rule-was-wrong-four-times, the-hooks-the-mutation-gate-never-reads, the-edge-case-two-validators-graded-pass]
---

# Applications: decisions taken inside screens and services, about 530 of them, instead of 0

## User impact

Coverage and Stryker read `.core.ts` and `.utils.ts` alone. A decision taken
elsewhere can be wrong with every test green, and the operator waits one more
review round for it.

| December, first reviews | Seen | Expected |
| --- | --- | --- |
| Behaviours sent back as untested, whose code was right | 68 | 0 |
| Among them, a decision taken outside a pure function | 16. The 52 others are 19 forgotten connections and 33 labels or styles (sorted by one reader) | 0 |
| Sentences of a spec the application did not hold, under a green test | 32 | 0 |
| Among them, decided outside a pure function | about 16 (inferred, partly read in the code) | 0 |

A runner of Last Loop who opened an over-long reset link read « Réessaie ». The
specification promised to tell him to ask for a new link. The limit was decided
in `auth.schema.ts`, before the code that knows what to answer.

## Causal chain

- A decision was wrong or unproven, and the tests were green.
  - It sat in a component, a hook, a schema or a service.
    - The rule `conditions-live-in-pure-functions` let it through. 1,986 conditions pass it today, and 16 of 60 drawn at random were real decisions (measured on the sample).
      - The rule looked for a branch, `if` or `? :`. `n >= max` stored in a `const` is none.
        - On 8 August the exemption of anything already named took its findings from 101 to 0 (`8c28403de`). [The record of that day](./purity-rule-was-wrong-four-times.md) counts the 0 as a success.
      - The author copied a model. The model for an API says « read everything, then let one pure function decide the shape ». None for a screen said where the decision goes.

## Root cause of occurrence

*Thought a decision is a branch, and that naming its result has put it in its
place. Actually it is any answer computed from two facts or two amounts, and a
name leaves it in a file nobody holds.* (Method)

The first version of the rule and the one of this morning were both run on
`const isFull = n >= max`. Both accept it.

## Detection failure causes

- **Lint:** it held the same belief as the author.
- **Coverage and mutation:** they print a success, and never say which changed files they did not read.
- **Technical review:** it asks for one covering test per sentence. The test existed, on another situation.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Test each changed line of every file | ours, with [Stryker](https://stryker-mutator.io/) on components | up to 16 minutes per change, about a third of the lines printed only draw, and nothing obliged anyone to run it. Built, then deleted |
| Write each situation as a line of the specification | [Example Mapping](https://cucumber.io/blog/bdd/example-mapping-introduction/) | no tool read the line. Built, then deleted |
| One pure function returns the finished view, and the screen draws it | [Gary Bernhardt, « Functional Core, Imperative Shell »](https://www.destroyallsoftware.com/screencasts/catalog/functional-core-imperative-shell), and our API model | chosen. The gates that exist hold the decision with no new one |
| Leave it | ours | 53 places in Last Loop alone |

## Countermeasure

Eight applications held 345 such places, the shared package, `infra/` and one
script 12 more. All are at 0, with no exception written. Each screen or
service reads its facts and asks one pure function for its view. Stryker
catches every defect it plants in the changed lines of the pure files.

Reading the screens this way showed defects no test held. Seventeen places in
six applications hid what they had read when a refresh failed. The openings
search hid its « show all » button, and Talos's sign-in page had no way out of
a failed first read. Each now has a test.

## Eradication

The rule has no option and no exemption for a name any more. Two facts
combined, or two amounts ordered, are refused outside a pure file, in the whole
repository. The model screen reads everything, asks one function for its view,
and draws it.

**Gone:** the exemption of 8 August, the line-by-line test command with its two settings files, and the « Case » lines of the specifications.
**Search:** `node_modules/.bin/oxlint`, no finding of `conditions-live-in-pure-functions` over the whole repository, and no `eslint-disable` added for it

**Reference:** the commit adding this file.

```diff
-  const isPending = registerPunch.isPending || recordPassage.isPending;
+  const { tiles, shownTiles, counts } = describePunchPanel({ … });
```

| Way | Run | Result |
| --- | --- | --- |
| const isPending = registerPunch.isPending \|\| recordPassage.isPending; | `node_modules/.bin/oxlint`, on a component with that line | refused |
| Two amounts compared, stored in a `const`, passed as a property or returned by a hook | `node_modules/.bin/oxlint`, on a component with each | refused |
| Two amounts compared in a guard clause, a filter, an object or the key of a table | `node_modules/.bin/oxlint`, on a component with each | refused |
| Two booleans whose names claim nothing, `a.late && a.done`, or facts put in a list, `[isA, isB].every(Boolean)` | `node_modules/.bin/oxlint`, on a component with each | passes |
| A fallback that decides, `q.count ?? 0` | `lint-rules/conditions-live-in-pure-functions.js`, run on it | passes |
| A business limit held in a schema, `.max(80)` | `lint-rules/conditions-live-in-pure-functions.js`, read. It sees no comparison | passes |
| A pure function that decides wrong, with a test that agrees | `pnpm exec stryker run`, which starts from the code | passes |
| A button connected to nothing | removing one of the team page left 1,010 tests green, `pnpm --filter last-loop-lepin run test:core` | passes |
