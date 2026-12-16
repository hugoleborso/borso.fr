# Add the next concert to Google Calendar or the device's calendar

The operator asked that a visitor signing up on pragma's public concert page
can add the concert to Google Calendar, not only through the calendar file.
After a first version with a separate Google button, he asked for one
calendar button that opens a choice, and for a link to the band's Instagram.
Icons matter to him: each choice carries its own. The members' app at
`/app` is out of scope.

## What a visitor sees

1. The ticket keeps one calendar button where it was, before the sign-up and
   after it. It reads "Agenda" (English: "Calendar") from 1024 px and shows
   its calendar icon alone below. Its accessible name and tooltip are
   "Ajouter à mon agenda" (English: "Add to my calendar"), so the visible
   "Agenda" is part of the name a voice-control user says.
2. A tap opens a menu above the button with two choices, each with its icon:
   - "Google Agenda" (English: "Google Calendar"), with the Google logo.
   - The device's own calendar, named and drawn after the device: "Calendrier
     Apple" with the Apple logo on an iPhone, an iPad or a Mac; "Outlook"
     with a calendar icon on Windows; "Agenda du téléphone" (English: "Phone
     calendar") with a calendar icon on Android; "Fichier agenda (.ics)"
     (English: "Calendar file (.ics)") with a download icon anywhere else.
3. "Google Agenda" opens Google Calendar's new-event page in a new tab,
   prefilled with the same event the calendar file holds.
4. The device's calendar opens the concert's calendar file in the same tab,
   as the calendar button did before, so the phone offers to add it.
5. A tap outside the menu, or Escape, closes it and opens nothing.
6. The page header shows the Instagram logo at the top right, across from
   the pragma logo. It opens `https://www.instagram.com/pragma.musik/` in a
   new tab, and its accessible name is "pragma sur Instagram" (English:
   "pragma on Instagram").
7. From 375 px up, no button leaves the screen and the page never scrolls
   sideways, before and after the sign-up. The bottom bar keeps one row.

## The prefilled Google event

8. The link is `https://calendar.google.com/calendar/render?action=TEMPLATE`
   with `text`, `dates`, and `location` and `details` when present.
9. It carries what the calendar file carries: the summary `pragma · <venue>`
   or `pragma`, the start, an end two hours later, the venue as location and
   the public message as details. One rule in `domain/` builds the summary
   and the end for both, so they cannot drift.
10. `dates` is `YYYYMMDDTHHMMSSZ/YYYYMMDDTHHMMSSZ` in UTC, so Google places
    the concert at the right hour whatever the visitor's time zone.

## Out of scope

- A Google sign-in or the Google Calendar API. The link needs neither.
- Outlook web links. Outlook on Windows opens the calendar file.
