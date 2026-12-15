# Add the next concert to Google Calendar

The operator asked that a visitor signing up on pragma's public concert page
can also add the concert to Google Calendar, not only through the calendar
file. The members' app at `/app` is out of scope.

## What a visitor sees

1. Beside the existing calendar button, the ticket offers a Google Calendar
   button, before the sign-up and after it. It reads "Google" below 1024 px
   and "Google Agenda" (English: "Google Calendar") from 1024 px. Its
   tooltip is "Ajouter à Google Agenda" (English: "Add to Google Calendar").
   Every text goes through i18n.
2. A tap opens Google Calendar's new-event page in a new tab, prefilled with
   the same event the calendar file holds, so the visitor saves it in one
   tap and keeps the concert page.
3. The calendar file button keeps its behaviour, so Apple Calendar and
   Outlook users lose nothing.
4. From 375 px up, no button leaves the screen and the page never scrolls
   sideways, before and after the sign-up. The two calendar buttons sit
   together and wrap together. After the sign-up on a phone they take a
   second row of the bottom bar, under "Inscrit·e" and "Un·e ami·e", and the
   page keeps enough bottom space that the taller bar hides no content.

## The prefilled event

5. The link is `https://calendar.google.com/calendar/render?action=TEMPLATE`
   with `text`, `dates`, and `location` and `details` when present.
6. It carries what the calendar file carries: the summary `pragma · <venue>`
   or `pragma`, the start, an end two hours later, the venue as location and
   the public message as details. One rule in `domain/` builds the summary
   and the end for both, so they cannot drift.
7. `dates` is `YYYYMMDDTHHMMSSZ/YYYYMMDDTHHMMSSZ` in UTC, so Google places
   the concert at the right hour whatever the visitor's time zone.

## Out of scope

- A Google sign-in or the Google Calendar API. The link needs neither.
- Outlook web links.
