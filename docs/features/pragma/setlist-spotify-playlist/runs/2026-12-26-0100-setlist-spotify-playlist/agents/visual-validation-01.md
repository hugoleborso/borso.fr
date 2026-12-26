---
status: failed
summary: Visual validation run 1 fails on a760d1082 with three FAIL rows (T1, D1, I4), two UNVERIFIABLE rows (28, 34) and five questions for the operator.
artifacts:
  - docs/features/pragma/setlist-spotify-playlist/validation/visual-validation-2026-12-26-0344.md
---

Verdict FAIL, read from the report's verdict line. The three FAIL rows are local code defects, so no `next` is set and the workflow starts a fix round.

FAIL rows, as the report words them:

- T1. A field with no bound the user can overflow: the Spotify account name on the Band line. At 375 × 553, 34 letters make the document 558 for 553, and 30 W put the row's bottom at 512 under the tab bar's top at 496.
- D1. On a concert setlist, the menu's last entry "Supprimer" is cut off at 667 × 375 and nothing scrolls to it.
- I4. Setlist page: no unnecessary or long text. The subtitle « Concert · sam. 2 janv. 2027 · 7 morceaux » repeats the back link « Concert · sam. 2 janv. 2027 » one line above, and the icon button now makes it wrap.

UNVERIFIABLE rows:

- 28. A preview is never connected. Its menu shows the dimmed entry. No preview exists in this run, and which of `none` and `unavailable` a preview answers was not observed.
- 34. The `state` is older than ten minutes. Not run: nothing in the app or the fake sets the clock, and the state's expiry is inside its signature.

Questions the report leaves for the operator:

- With another account connected, the header still shows the icon button to the first account's playlist while the menu reads "Créer la playlist". Should the icon stay in that state?
- With no credential, the menu's hint reads "Groupe › Spotify" and the Band line reads "Indisponible" with nothing to tap. Should the hint show in that state?
- Nothing on the Band tab says that a connection was declined or failed. Should a line say it?
- A 120-W setlist name takes ten lines beside the icon button at 375 px. Should the title be clamped?
- The left-out count shows only once a setlist is exported. Should it show before the first export?

Evidence sits in `docs/features/pragma/setlist-spotify-playlist/validation/.pending-upload/2026-12-26-0344/` of the shared checkout, gitignored.

Not done: the four screenshots the FAIL rows cite are not published. Auto mode refused `scripts/pr/publish-screenshots.sh` from the shared checkout (reason given: Undermining Oversight), so the report's `F/` links answer nothing yet. The files are `40-band-account-name-5-375.png`, `D1-menu-delete-cut-667x375.png`, `09-exported-header-375.png` and `I1-band-name-30w/375x553.png`. The script publishes by basename, so the last one needs the target folder `visual-validation-2026-12-26-0344/I1-band-name-30w` to land where the report cites it.
