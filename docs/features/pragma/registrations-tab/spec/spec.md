# Concert sign-ups in their own tab, searchable

The operator asked to show the list of people signed up for a concert in a
tab of its own, separate from the public page settings, to search in it,
and to confirm a delete before it happens.

Band members use it at and around a concert, to find one fan in a long
list, to run the prize draw, or to remove a sign-up.

## What a member sees

1. A concert's session page has a new view tab "Inscrits" (English:
   "Signed up"), after "Page publique". Practices do not get it.
2. The "Page publique" view no longer shows the sign-up card. It keeps the
   QR code, the poster and the announcement form.
3. The "Inscrits" view shows the card titled "Inscrits (N)", with the
   "Voir la page publique" link, the draw button, the winners and the
   list, as before. N counts every sign-up, whatever the search.
4. Above the list, a search box filters the sign-ups by first name or
   email. Matching ignores case, accents and the spaces around the text,
   so "helo" finds "Héloïse".
5. When nobody matches, the card says "Personne ne correspond à
   « <text> »." (English: "Nobody matches “<text>”.").
6. The draw still picks among every sign-up, not only the ones the search
   shows.
7. Removing a sign-up opens a confirmation sheet first (unchanged
   behaviour, kept).
8. Removing the concert poster in "Page publique" now opens a
   confirmation sheet too. Cancelling keeps the poster.
9. The address `?view=registrations` opens the new tab directly.

## Evidence

- Views: `listSessionViews` in `site/src/routes/sessions/session-page.core.ts`,
  held by its unit test.
- Search: a pure `filterRegistrations` in a `.core.ts`, held by its unit
  test.
- Screens: `/visual-validation` at 375 px and desktop.

## Out of scope

- No API, schema or ordering change. The list stays newest first.
- No search on the wished song or on the member a fan comes for.
