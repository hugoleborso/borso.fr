---
date: 2026-12-27
introduced-at: implementation
detected-at: production
severity: medium
related-pr: '#616'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/archipel/site/src/components/organisms/TradeTray.tsx, apps/archipel/site/src/components/organisms/OwnOfferTray.tsx, apps/archipel/browser/contacts.test-utils.ts, apps/archipel/browser/browser-table.test-utils.ts, apps/archipel/browser/crowded-table.test-utils.ts]
time-to-detect: hours
tags: [archipel, layout, testing, review, cost]
zone: apps/archipel/site/src/components/organisms/TradeTray.tsx
weak-point: prose-stands-in-for-a-check
recurs: [twelve-visual-runs-each-reopened-by-the-last-fix, fourteen-rounds-on-phones-nobody-named]
---

# Archipel: a received offer covers up to 31 px of the answers to your own, instead of 0

## User impact

In a rush of six with cities, a player who sent an offer and receives another
one sees the second drawn over the answers to the first. Measured on the code
in production, `7b00ef8f7`, on 2026-12-27, with two kinds given and two asked:

| Window | Names | Seen | Expected |
| --- | --- | --- | --- |
| 375 x 553 | the short names of the tests | 3 px covered | 0 |
| 375 x 553 | « Émile-Édouard Châtelain » for everyone | 17 px covered | 0 |
| 375 x 553 | 24 W for everyone | 31 px covered | 0 |
| 320 x 568 | 24 W for everyone | 37 px covered | 0 |

No player reported it. The same pull request took seven visual rounds, each
one failed, many of them on two parts of the table in contact.

## Causal chain

- The received offer is drawn over the answers.
  - The tray of the own offer is taller than the room above the received one.
    - `f76a25c47` made each answer write its name whole, up to four lines, as
      the round before asked. The version before shows no overlap, and that one
      does (measured by the new check on both).
      - The tests of that fix measured the answers, never the tray against the
        bar under it.
        - Five rounds looked at that version or a later one and none drew this
          state. Each fix added a
          measurement of the part that had just been reported, `measureSeats`,
          then the log line, then the strip, then the row of seats.

## Root cause of occurrence

*Thought a defect of layout belongs to the part it was seen in, actually a
contact belongs to a pair, and a part made to fit pushes on the next.*

The briefs of the shipping session say it. At 04:15 each defect « gets a check
in the browser test that already measures that part ». At 05:00 « make each part
hold its widest possible content by construction ». At 06:26 and 07:30 the
round is announced as the last. No brief read asks for the same contact in
another part. The ones before 04:06 were not read.

The demonstration is the new check, which names no part, run on the site as it
was at each round. The number is how many states showed the contact.

| Contact | Reported at | 23:34 | 01:32 | 03:38 | 04:55 | 06:30 | 07:32 | 08:50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Status badge on the name | 01:32 | 8 | 24 | 14 | 14 | 16 | 4 | 0 |
| Status badge on the cards | 03:38 | 27 | 24 | 24 | 16 | 0 | 0 | 0 |
| Button on the first die | 03:38 | 4 | 4 | 4 | 4 | 0 | 0 | 0 |
| Pause on the first die | 04:55 | 8 | 4 | 4 | 4 | 0 | 0 | 0 |
| Digits past the corner of a seat | 04:55 | 49 | 80 | 80 | 88 | 0 | 0 | 0 |
| Face on the name | 07:32 | 10 | 28 | 8 | 27 | 34 | 34 | 0 |
| Received offer on the answers | never | 0 | 0 | 2 | 2 | 2 | 2 | 2 |

Six contacts reported over five rounds were all there at the first one.

## Detection failure causes

- **Browser tests:** four functions each measured one part, written after its
  defect. The state with two offers was drawn at 375 x 540 with short names and
  one card on each side.
- **Visual validation:** it looks at pictures. Four reports note that the
  pictures before theirs already showed the defect they name.
- **The two earlier entries** fixed the test data, then the screen sizes. The
  third free input, which pairs are looked at, stayed open.

## Countermeasure

When it is short of room, the tray of a sent offer writes its labels smaller,
draws its cards at 32 px and, under 360 px wide, tightens the answers. The first
version of this fix stopped there. It held two kinds of cards and failed on
three, by 17 px, which the visual check found.

## Eradication

**Type:** structural impossibility (level 1) for this overlap, detection
(level 4) for every other pair of parts.

The tray of a sent offer cannot be taller than its room. Its answers are the
one list that scrolls inside it, so more cards or longer names never push it
over the received offer.

```diff
-  'flex w-full shrink-0 flex-col …'
+  answers === undefined ? 'shrink-0 …' : 'max-h-full min-h-0'
```

**Reference:** the commit adding this file. `openTable`, `show`, `play` and
`close` of the browser tests all end on the check, so no test can draw a still
table and skip it. `crowded-table` draws the fullest moments of a game with the
widest names on the six screens. The measurements of one part at a time leave.

```diff
-          ...(isUnderStatus(name, 0) ? ['status over name'] : []),
-          ...(cards.some((card) => isUnderStatus(card, statusRing)) ? ['status over cards'] : []),
+  await waitUntilStill(page);
+  expect(await listContacts(page)).toEqual([]);
```

**Proof it can fail:** with the old tray, the crowded table fails at 320 x 568
and 375 x 553. With the badge of the open seat at its full size, six tests of
two files fail at 375 px and name the face that leaves its seat.
`contacts.browser.test.ts` plants ten more in a page, a seat outside the
window among them, and reads their names.

**Limit:** it sees contacts and spills. A disc off centre, digits on two
heights or a cut name are still found by eye or by a test of their own. A state
no test draws is not measured.

**Similar instances:** Pragma's browser tests measure no layout, and the other
applications have none (`ls -d apps/*/browser`).
