---
status: failed
summary: The technical validation fails because the join screen no longer shows the level of a bot (A25) and no test holds that content (D41).
artifacts:
  - docs/features/archipel/lagoon-look/validation/technical-validation-2026-12-26-2250.md
---

A fix round starts from the two blocking rows. The report has no UNVERIFIABLE row.

Blocking findings:

- A25 — the join screen no longer shows the level of a bot, while behaviour 16 keeps the content of that screen.
- D41 — no test holds that content, so the loss passes the suite.

Non-blocking findings:

- A24 — the rules open on a flat gradient instead of the live sea.
- B04 — the core spec says both « one row » and « a 2 x 2 grid » for the seats a spectator sees.
- B05 — two entries of `VOCABULARY.md` are wrapped badly.

Defects and questions of the Notes:

- A25 can be read another way. Behaviour 4 changes how a bot is shown, and the level icon stood inside the disc it replaces. If the operator wants the level gone from the invitation, the spec should say so, and both blocking rows fall.
- On a wide table a refusal is pinned at the top of the log. Can an open « Construire » panel cover it? For /visual-validation.
- While a refusal is live on the phone, « Construire » leaves the row and is reached from the own seat. Is that wanted for these seconds? The spec does not say.
- The « Construire » panel stays asked while a draft or an owed decision hides it, so it opens again afterwards. Is that wanted? The spec does not say.
- The least time between two frames is 32 ms, which allows 31.25 images a second on a screen whose period divides 32 ms, such as 125 Hz. Does « 30 at most » need to be that exact?
- The cost of the sea on a phone's battery is not measured. The spec accepts it.
