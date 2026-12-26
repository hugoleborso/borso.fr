---
status: done
summary: Visual validation run 2 passes on e69053043 except one UNVERIFIABLE row (28), with three questions for the operator and no FAIL row.
artifacts:
  - docs/features/pragma/setlist-spotify-playlist/validation/visual-validation-2026-12-26-0414.md
---

The verdict is PASS_EXCEPT_UNVERIFIABLE. The report is `docs/features/pragma/setlist-spotify-playlist/validation/visual-validation-2026-12-26-0414.md`.

No row FAILs, so no screenshot was published under the fail address. The run's screenshots sit in `docs/features/pragma/setlist-spotify-playlist/validation/.pending-upload/2026-12-26-0414/` of the shared checkout until the pull request has a number.

## UNVERIFIABLE

- 28: A preview is never connected. Its menu shows the dimmed entry. The branch has no pull request, so no preview exists. The dimmed entry is observed for both states the API answers without a connection. Which one a preview answers was not observed.

## Questions the report leaves to the operator

- A Spotify account name wider than 156 px at 375 px ends in « … » on the Band line, and the whole name is only in the `title` attribute. Should a member on a phone be able to read the whole name?
- At 667 × 375 a swipe that starts on the open menu scrolls the menu to its end, then the page behind it by 62 px. Should the page stay still while the menu is open?
- With no connection, an exported setlist still shows the icon button and « 2 absents de Spotify ». Should they stay?
