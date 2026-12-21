# Visual validation, done by the main session

Verdict: NOT RUN BY THE VALIDATOR AGENT.

The operator asked to open the pull request without the validators, on
2026-12-17. This session's harness denied every `Agent` call with
`isolation: "worktree"`, so the `visual-validator` agent never ran. This file
records the check the implementing session made itself, so it is not an
isolated review.

## What the implementing session checked

Local dev server (`scripts/dev-server.sh start pragma`), viewport 375 x 812,
four sign-ups seeded through the API, on commit 4690a6ede.

| Spec behaviour | Seen |
| --- | --- |
| 1. "Signed up" tab after "Public page" on a concert | Yes, `?view=registrations` selected it |
| 3. Card with count, link, draw and list | Yes, "Signed up (4)" |
| 4. Search filters by name, accents folded | Yes, "helo" left only Héloïse |
| 5. No-match message | Yes, "Nobody matches “zoe”." |
| 7. Removing a sign-up confirms first | Yes, sheet naming Marc and his email |
| 9. Address opens the tab | Yes |

Not seen in a browser: behaviour 2 (public tab without the card), 6 (draw on
every sign-up) and 8 (poster confirmation), held only by unit tests.
Desktop width was not checked.
