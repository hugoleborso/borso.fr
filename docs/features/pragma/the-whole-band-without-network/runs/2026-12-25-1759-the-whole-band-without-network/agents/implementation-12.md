---
status: done
summary: A test signs in, closes the app, cuts the network and opens every screen behind the sign-in. Each view shows all that it shows with the network. Another test plays two members on the real API, one of them with no network, on one song and on one setlist, and both keep their work.
artifacts:
  - apps/pragma/site/src/routes/band-without-network.test.tsx
  - apps/pragma/test/two-members.test.ts
  - apps/pragma/site/src/lib/kept-writes.test.tsx
  - apps/pragma/site/src/one-missing-read.test-utils.ts
  - docs/dantotsus/the-setlist-missing-on-stage.md
---

**Checked:** the 200 core tests the change touches, the 5 new end-to-end tests and the 6 browser tests in Chromium pass. Typecheck, oxlint, oxfmt and knip are clean. No product code changed.

**Unverified:** WebKit, and an installed app on an iPhone. The walk runs in jsdom, which draws no layout and no 3D stage.

What the tests hold:

- **The offline walk** replaces `concert-without-network.test.tsx` and keeps its cases on the whole application. It reads the routes from `App.tsx`, so a new gated screen is walked without being named. It compares every tab with the same tab read online. Before each screen the disk goes back to what signing in alone left there.
- **The day after the concert**, with a later one planned, the walk finds no address of a friend on the disk.
- **Two members**, through the site's own band code against the real API and database: two fields of one song both hold, the last to arrive wins on one field, a new order holds with a song added and another removed meanwhile, a song created then added offline joins the order of the other member, and a note on a song somebody deleted gives one message that names it.
- **The merged spec** keeps its cases. One was missing for its table: a change set aside after eight answers of 500 lets a later change of its row leave, and puts its value back when sent again.

Each of these was seen to fail on a broken version: a list left off the disk, a screen reading a plain query, the friends not dropped, an order that forgets an added song, and a change that sends a field nobody touched.

To know in review:

- **Two addresses are not compared.** `/sessions/slots` has its own case, which finds the sentence about the network. `/oauth/consent` is not walked, because its whole content is asked from the server.
- **Three texts may leave with the network**: "No round is running.", and "The stage is loading…" and "Full screen" on the 3D stage, which jsdom cannot draw.
- **A red line shows over data that is on the phone.** With no network, once the first reads have failed, the line "The latest data could not be loaded. Check the connection." appears at the top of screens that show their data. The rule that decides it is the same on `main`. The offline banner now says the same thing beside it. The spec does not name that line, so it is unchanged, and `/visual-validation` will meet it.
