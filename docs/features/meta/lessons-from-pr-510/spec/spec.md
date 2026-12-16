# Anchor buttons keep their icon

PR #510's sweep makes pragma's `ButtonAnchor` refuse a button without an icon
at compile time, and merges two patterns in the Google Calendar link builder.
Nothing a member or visitor sees should change. This spec lists the screens
that draw those buttons, so a browser pass shows each one unchanged.

## What a member sees

1. On a song's page, each listening link (Spotify, Deezer, YouTube and the
   others the song has) shows its provider's logo beside its name.
2. On the session finder page (`/app/sessions/find` or wherever "find a slot"
   leads), the band calendar subscription link shows a calendar icon beside
   its label.
3. In the profile's calendar feed card, the link that opens the calendar
   shows an external-link icon beside its label.
4. In the inspiration form, the search link shows a search icon beside its
   label, and a YouTube passage's open link shows an external-link icon.

## What a visitor sees

5. On the public concert page, Agenda opens the menu, and "Google Agenda"
   links to `https://calendar.google.com/calendar/render?action=TEMPLATE`
   with `dates` in the form `YYYYMMDDTHHMMSSZ/YYYYMMDDTHHMMSSZ`, two hours
   apart, with no `-`, `:` or milliseconds left in it.

## Every screen

6. At 375 px wide, none of these buttons leaves the screen and no page scrolls
   sideways.
