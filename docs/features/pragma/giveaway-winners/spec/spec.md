# The winners of a giveaway stay known, with their emails

## Goal

After a concert's prize draw, a band member writes to the winners. Today the draw lives in the memory of one page: a reload loses it, no other member sees it, and on a phone the winners show without their emails. The operator asked for the winners' emails, a "winner" tag on them and a filter to find them.

The smallest change that meets it: the draw is saved on the sign-ups, and the tab "Inscrits" of a concert tags and filters them.

## Data

`concert_registration` gets one nullable column, `drawn_at` (timestamp with time zone). A sign-up with a value is a **winner**, drawn at that time. A null is not a winner, so the existing rows need no backfill.

`POST /api/concert-registrations/concerts/:sessionId/registrations/draw` with `{ "replacesWinners": boolean }` draws three sign-ups of the concert, or all of them when there are fewer, and answers with the list of sign-ups. The list of sign-ups the members read carries `drawnAt`. No public page and no fan-facing answer carries it.

## Behaviours

1. **A draw is saved.** "Tirer au sort 3 gagnants" picks three sign-ups at random on the server and saves them as winners. A reload, another phone and another member show the same winners.
2. **A winner is tagged.** The row of a winner carries the tag "Gagnant" beside the first name, and its email shows whole, on a phone too.
3. **A filter finds the winners.** A button "Gagnants" with their count stands by the search. It shows once a concert has a winner. On, the list holds the winners alone, and the search works inside them. A draw turns it on, so the three emails are on the screen at once.
4. **The blue line of winners leaves.** The tag and the filter say the same thing, with the emails.
5. **A second draw asks first.** When the concert has winners, the button asks for a confirmation that says the current winners lose their place. Confirmed, the three new ones replace them in one write.
6. **Two members who draw at once keep one draw.** A draw sent without `replacesWinners` on a concert that already has winners changes nothing and answers 409. The page then shows the winners already drawn, and says that the draw was already made.
7. **Removing a sign-up removes its win.** The other winners stay, and nobody is drawn in its place. A removal without an answer says, beside the search, that it is not confirmed, and the page reads the list again. A sign-up already gone counts as removed. Removals and draws wait for one another: their buttons are disabled until the answer comes.
8. **A draw without an answer says it is not confirmed**, near the button. The page then reads the winners again, because the server may have saved the draw before the connection dropped. A draw the server refused changes nothing.
9. **It fits.** The tab keeps one scroll, the list of sign-ups, at 375 x 667 and at 1280 x 720.

*Video path:* `/sessions/CONCERT?view=registrations`, draw, read the three emails, reload, turn the filter off and on, search inside the winners, draw again, cancel, draw again, confirm.

## Rejected

| Option | Why not |
| --- | --- |
| Keep the draw in the browser and show the emails on a phone | A reload still loses the winners |
| A table of draws | Nobody asked for the history of past draws |

## Out of scope

- Writing to the winners from the app.
- The draws made before this change. They were never saved, so nothing can bring them back.
