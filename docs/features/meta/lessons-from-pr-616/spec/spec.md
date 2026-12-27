# A crowded Archipel table never draws two parts over each other

Tier 1, written with the lessons of PR #616. The defect was found by the check this spec adds.

## Goal

Friends who play a rush of Archipel on a phone see every answer to their own offer while another offer waits. The next visual change of the table is refused by a test when two parts touch, instead of being found one contact at a time.

## Behaviours

1. In a rush of six players with cities, with an own offer sent (two kinds given, two received) and another offer received, no part of the own offer is under the received one. It holds at 320 x 568, 375 x 553, 390 x 650, 412 x 720, 667 x 375 and 1280 x 720, with short names, with names of 24 characters and with 24 W.
2. The tray of a sent offer gets tighter only when its room is under 324 px high. The labels « Tu donnes » and « Tu reçois » stay. Elsewhere it looks as before.
3. Each answer that can be concluded keeps a touch area of 44 px at 375 px.
4. Every state a browser test of the table opens, shows, measures once still or closes on, with reduced motion, fails its test when two parts are less than a pixel apart, when a part leaves the window or the surface it is painted on, or when the table scrolls on a window of 375 x 540 or more. What is drawn over something on purpose is listed at the top of `apps/archipel/browser/contacts.test-utils.ts`.
5. `scripts/pre-push-passed.sh <base>` prints the gates of all the pushes between `<base>` and HEAD. A document committed after them changes nothing, and neither does `main` merged between them. It prints nothing when a push is missing.
6. An `agent-browser` session with no command for ten minutes closes its browser.
7. The pipeline commits the friction a validator logged with the validator's report.

## Out of scope

The board itself, whose pieces overlap by design, two lines of one name, and the other applications.
