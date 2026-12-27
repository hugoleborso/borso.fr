# A crowded Archipel table never draws two parts over each other

Tier 1, written with the lessons of PR #616. The defect was found by the check this spec adds.

## Goal

Friends who play a rush of Archipel on a phone see every answer to their own offer while another offer waits. The next visual change of the table is refused by a test when two parts touch, instead of being found one contact at a time.

## Behaviours

1. In a rush of six players with cities, with an own offer sent and another offer received, no part of the own offer is under the received one, whatever the cards of both and the names of the players. The tray of the own offer never passes the room above the received one. When its content does not fit, the answers scroll inside it, as the one list of the tray.
2. The tray of a sent offer gets tighter when its room is under 324 px high, on a window under 667 px high. The labels « Tu donnes » and « Tu reçois » stay, and no count of cards covers another card or an answer. With two kinds given and two received and names of 24 ordinary characters, the answers show whole on the six screens with no scroll. Elsewhere the tray looks as before.
3. Each answer that can be concluded keeps a touch area of 44 px at 375 px.
4. Every state a browser test of the table opens, shows, measures once still or closes on, with reduced motion, fails its test when two parts are less than a pixel apart, when a part leaves the window or the surface it is painted on, or when the table scrolls on a window of 375 x 540 or more. What is drawn over something on purpose is listed at the top of `apps/archipel/browser/contacts.test-utils.ts`.
5. `scripts/pre-push-passed.sh <base>` prints the gates of all the pushes between `<base>` and HEAD. A document committed after them changes nothing, and neither does `main` merged between them. It prints nothing when a push is missing.
6. An `agent-browser` session with no command for ten minutes closes its browser.
7. The pipeline commits the friction a validator logged with the validator's report.

8. The red mark of a refused action stands over the tray of an offer, not under it.
9. A received offer of more than six pictures and numbers draws one picture of each kind with its count, smaller. Under 360 px wide, three kinds on one side are enough to draw them smaller. So any offer the game accepts, up to seven kinds for one with twelve cards of each, stays clear of its buttons and of the own offer on the six screens, and with no inset at least one answer to the own offer shows whole when the names are ordinary words of up to 24 characters. With 24 W, or with an answer that is a long counter, it may take a scroll.

## Out of scope

The board itself, whose pieces overlap by design, two lines of one name, and the other applications.
