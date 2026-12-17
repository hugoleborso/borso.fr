# Anchor buttons keep their icon

PR #510's sweep makes pragma's `ButtonAnchor` refuse a button without an icon
at compile time, and merges two patterns in the Google Calendar link builder.
Nothing a member or visitor sees should change. This spec lists the screens
that draw those buttons, so a browser pass shows each one unchanged.

## What a member sees

1. On a song's page, each listening link to a provider pragma knows
   (Spotify, Deezer, YouTube) shows that provider's logo beside its name. A
   link to any other site shows the generic external-link icon beside "Lien"
   ("Link"), as before this change.
2. On the slot finder page (`/sessions/slots`, from the Sessions page's
   "Trouver un créneau" link), the band calendar subscription link shows a calendar icon beside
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

6. At 375 px wide, in French and in English, each of these buttons stays
   inside its card, none leaves the screen, and no page scrolls sideways.
