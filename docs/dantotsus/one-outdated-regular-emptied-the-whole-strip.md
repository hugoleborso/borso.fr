---
date: 2026-11-23
introduced-at: implementation
detected-at: qa
severity: medium
related-pr: '#389'
fix-commits: [a48054a0f, c122c579d, self]
eradication-level: 1
eradication-paths: [eslint-rules/no-browser-storage-outside-adapter.js, packages/shared/persistence/browser/browser-storage.adapter.ts, packages/shared/persistence/browser/stored-value.core.ts, apps/borsouvertures/site/src/state/persistedState.utils.ts, apps/skull-king/site/src/lib/roster.core.ts]
time-to-detect: 1 hour after the merge
tags: [skull-king, frontend, validation, visual-validation]
zone: apps/skull-king/site/src/lib/roster.core.ts
recurs: none (no earlier entry covers a stored list read as one block)
---

# One outdated regular emptied the whole strip

## User impact

PR #389 shipped Skull King's pirates to prod. The visual validation of PR #400
found the defect on its first run (`visual-validation-2026-11-23-2015.md`,
row 12), about an hour after that merge.

| | Seen | Expected |
| --- | --- | --- |
| One stored regular holds a hair this version no longer offers | All 8 regulars vanish from the home screen; storage still holds 8 | 7 regulars as before, and the 8th wearing the pirate of the seat they take |

## Causal chain

- The regulars strip on the home screen is empty.
  - `readRegulars` answered `[]`.
    - It parsed the whole stored list in one call, so one entry with an
      unknown enum value failed the whole array. Commit `ba0557404` (PR #389)
      wrote it:

      ```ts
      // @FollowsBlueprint core-persisted-slice-parsed-not-trusted
      const regulars = z.array(rosterPlayerSchema).safeParse(stored);
      return (regulars.data ?? []).map(…);   ← ❌ one bad entry, no regulars
      ```

      - The agent copied the blueprint it names. At `ba0557404^`, its
        description in `apps/banana-rush/site/src/lib/player-session.core.ts`
        said it "answers an empty slice for anything that does not match", and
        its own `readSeats` parsed a map of seats the same way (Machine).

## Root cause of occurrence

*Thought a stored slice is valid or invalid as a whole, actually each entry of
a stored list ages on its own.* (Machine)

The canonical example said so. `git show ba0557404^:apps/banana-rush/site/src/lib/player-session.core.ts`,
line 13: "Parses the stored text through a schema and answers an empty slice
for anything that does not match". For one record that is right. For a list or
a map, one entry written by an older build throws away every other entry. The
agent followed the blueprint it was given, so the cause is the example, not
the agent.

## Detection failure causes

- **Unit tests:** `roster.core.test.ts` covered a missing avatar, never an
  unknown part beside valid regulars. The blueprint's own test never planted an
  outdated entry either.
- **Visual validation of PR #389:** its runs started from a clean storage, so
  no regular was ever written by an older build.

## Countermeasure

PR #400 reads each regular on its own (`a48054a0f`, `readRegular`). A regular
whose pirate no longer parses keeps its name and mark and wears the pirate of
their table seat.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** `a48054a0f` fixed Skull King and `c122c579d` fixed
`readSeats`. The commit adding this paragraph holds the property at the
storage boundary for every site.

What holds now:

- `packages/shared/persistence/browser/browser-storage.adapter.ts` is the only
  file that names `localStorage` or `sessionStorage`. Every site imports
  `deviceStorage` or `tabStorage` from
  `@borso/shared/persistence/browser/browser-storage`.
  `borso/no-browser-storage-outside-adapter` refuses the global, bare or read
  off `window`, `globalThis` or `self`, anywhere under an app's `site/` other
  than its tests. A reader cannot reach stored text without going through it.
- Every site that stores JSON parses it with
  `@borso/shared/persistence/browser/stored-value`. `parseStoredList` and
  `parseStoredMap` parse one entry at a time. `parseStoredRecord` takes a zod
  schema, and a record whose fields carry a `.catch` default keeps its other
  fields when one ages.
- Borsouvertures' `parsePersistedState` had the same defect at the field level.
  One retired board theme or one count out of range reset every setting,
  side and opponent included, to the defaults (read in the code it replaced,
  and in its tests named `rejects ...`). Its schema now gives each field a
  `.catch` default, and `DEFAULT_PERSISTED_STATE` is that schema parsed over
  `{}`.

```diff
-function readInitialState(): AppState {
-  try {
-    const raw = window.localStorage.getItem(STORAGE_KEY);
-    if (raw === null) return INITIAL_STATE;
-    return parsePersistedState(raw) ?? INITIAL_STATE;
-  } catch {
-    return INITIAL_STATE;
-  }
-}
+const store: { state: AppState } = {
+  state: parsePersistedState(deviceStorage.getItem(STORAGE_KEY)),
+};
```

**Proof it can fail:** the rule's suite refuses
`window.localStorage.getItem("borsouvertures.v1")` in `state/appState.ts`, and
in a site file named `browser-storage.adapter.ts`
(`no-browser-storage-outside-adapter.test.js`). The case `keeps every other
setting of a record holding a board this version no longer offers` fails on the
old `parsePersistedState`, which answered the defaults for the whole record.
`parseStoredList`'s `drops only the entry that no longer matches` fails on a
list parsed as one block.

**Similar instances:** `grep -rln 'localStorage\|sessionStorage'
apps/*/site/src | grep -v test` lists no file outside the tests (measured
2026-11-29). `apps/pragma/scripts/` drives a browser from Playwright and seeds
storage on purpose, so it is outside the rule.
