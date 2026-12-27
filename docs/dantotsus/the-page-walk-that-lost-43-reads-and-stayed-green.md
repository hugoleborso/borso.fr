---
date: 2026-12-27
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#610'
fix-commits: [7607bedc3, self]
eradication-level: 4
eradication-paths: [apps/pragma/site/src/one-missing-read-walk.test-utils.tsx, apps/pragma/site/src/__snapshots__/one-missing-read.txt]
time-to-detect: hours
tags: [vitest, tests, pragma, ci]
zone: apps/pragma/site/src/one-missing-read-walk.test-utils.tsx
recurs: none (no earlier entry has a test that checks fewer cases under the same titles)
---

# Pragma: the walk of pages with one read missing checked 211 reads instead of 254

## User impact

No user saw it, because the review stopped it before the merge. A Pragma page
could have said « Nobody has signed up » after a failed read, with every test
green.

| | Seen | Expected |
| --- | --- | --- |
| Reads the walk fails, over 44 addresses | 211, counted by the review of 06:13 | 254, counted by the same review on `main` |
| `/improvements` made to read the registrations with a bare `useLiveQuery` | the walk passes | the walk fails on that page |

## Causal chain

- A page that states something false passes the walk.
  - The walk never fails the registrations read on 43 of the 44 addresses.
    - `isOfTheScreen` answers `false` for that read, and `true` was expected.
      - `findBandList` names a list for it, and `null` was expected. This is the line of defect, in `ff4e7b6fd`:

        ```ts
        const route = Object.keys(READ_GROUPS).find((path) => matchPath(path, read) !== null);
        ```

      - The filter then drops any list the page itself did not subscribe to.

Trigger: put that line back and run
`pnpm --filter @borso-app/pragma exec vitest run --project core-ungated one-missing-read`.

## Root cause of occurrence

*Thought a list the page only reads ahead for another page cannot make this
page say something false, so failing it is wasted time, actually the walk
exists to catch a page that starts to use such a list without waiting for it.*

The belief is inferred from the sentence the same commit added to standard 06:
"It leaves out a list the page only reads ahead for another one, whatever its
address." The conversation before that commit was not read. The second half is
proven by the review, which gave `/improvements` such a read. The old walk
failed and the new one passed.

## Detection failure causes

- **CI:** the reads are a loop inside each test, so 43 fewer iterations leave the same titles, the same count of tests and a green run. The review's own comparison of titles found no loss either.
- **Standard:** its sentence was reworded in the same commit to fit the code, so code and standard agreed.
- **Review:** it caught the loss by recording the walked reads on both sides, by hand.

## Countermeasure

`2c60192e3`, in #610, put the exact lookup and the sentence of the standard
back. The review counted 254 reads again.

## Eradication

**Type:** detection (level 4)

**Reference:** the commit adding this file. The walk compares the reads it is
about to fail, address by address, with a tracked file. Dropping one fails CI,
and accepting the loss shows as deleted lines in the pull request.

```diff
         expect(unanswered).toEqual([]);
+        await expect(`${walked.join('\n')}\n`).toMatchFileSnapshot(WALKED_READS);
```

**Proof it can fail:** with the line of defect put back, both files of the walk
fail with "mismatched", and the difference lists the registrations read under
each address.

**What stays possible:** an author can update the file and lose reads on
purpose. A new page or a new read also needs the file updated, with `-u`.

**Similar instances:** `grep -rnE "for \(const .* of .*(filter|reads|walk)" apps/*/site/src`,
over the test files, finds two more. `heat-drawing.utils.test.ts` leaves out the
axis being compared, and `band-without-network.test.tsx` fills a cache. Neither
filters on what the code under test answers.
