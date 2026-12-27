# Invariants of mois-des-darons, in `site/src/lib`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Place

- Reading the place never rewrites the address, so the parameters an assistant
  sends to open its authorization survive a sign-in.
Held by: `navigation.store.test.tsx` › leaves the address it was opened on untouched
- A tap on the screen already open adds nothing to the history.
Held by: `navigation.store.test.tsx` › adds one history entry per screen, and none for the screen already open
- The back button closes what a tap in a list opened, and the list has not moved.
  What a link opened closes without leaving the application.
Held by: `navigation.store.test.tsx` › opens a task over its list without moving the list, and closes it like the back button
- An address never keeps naming a task or a board its list no longer holds, so
  one Back leaves the list, whatever was open over it.
Held by: `navigation.store.test.tsx` › closes a board and the component open over it, back to the list
- An address that names no known screen opens the ranking.
Held by: `navigation.core.test.ts` › falls back to the ranking for an address that names no known screen

## Similar task

- Two titles that share only a verb such as « aller » or « faire » are not alike,
  unless the new one holds nothing else.
Held by: `similar-tasks.core.test.ts` › does not find a task for « %s »
- A similar task never prevents a proposal. The member may send it anyway.
Held by: `site/src/routes/TasksPage.test.tsx` › sends the proposal as typed when the member insists
