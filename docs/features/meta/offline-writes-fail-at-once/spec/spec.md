# An action made offline fails at once, and says so

## Who it is for

Whoever plays or works on a phone that loses its network, in Archipel, Banana Rush, Borsouvertures, Last Loop, Skull King and Talos. Mois des darons has it since PR #606.

Today an action made offline waits without a word, and leaves by itself when the network comes back, even when its author has changed their mind. The cause is the default network mode of TanStack Query, analysed in `docs/dantotsus/the-proposal-that-left-after-its-author-gave-it-up.md`. The operator chose on 2026-12-27: « oui, échec tout de suite dans les six apps », for the option « le score n'est pas envoyé, un message le dit et tu réessaies ».

## Behaviours, in every application

- **O1** The query client sets `networkMode: 'always'` for every mutation. An action made offline is refused at once and is never sent later. A test of each application tells the library it is offline and checks both.
- **O2** Each action a person makes shows a message when the network refuses it, where they can read it: inside the sheet when the sheet stays open, on the screen that replaced theirs when theirs is gone. The message uses the failure display and the sentence the application already has. A new sentence is written only when none fits, in each locale, and is short.
- **O3** The message of an action goes away when the action is tried again.
- **O4** Nothing else a person sees changes: no layout, no other text.

## Behaviours by application

Found by reading every `useMutation` of the six applications. An action not listed already shows its message.

### Archipel

- **A1** A move in the game (`usePlayAction`), an exchange included, says that it failed. The notice can be read with a decision sheet open.
- **A2** Taking one's seat back (`useResumeSeat`) says inside its sheet that it failed.
- **A3** A reaction (`useSendReaction`) that fails says so. The `.catch` that hid it goes away.
- **A4** In the lobby, the failure of a colour or of the bots shows inside the sheet it was pressed in.

### Banana Rush

- **B1** The two automatic writes of `GamePage.tsx`, the end of a round and the seat at the next table, are nobody's action. They keep waiting for the network, with `networkMode: 'online'` on those two alone.
- **B2** When the server refuses one of them, the next attempt waits at least one second. Today the effect starts again at once, as fast as the refusals come. The retries go on, because no server timer closes a round.

### Borsouvertures

- **C1** Signing out says that it failed. The sync of the progress does not go through a mutation and does not change.

### Last Loop

- **D1** Signing out says that it failed, for a runner and for an organiser.
- **D2** The race-day screens print the browser's own « Failed to fetch ». They print the sentence the application already has for a missing connection, translated.
- **D3** Starting a race, finishing it and deleting an edition say that they failed, though the optimistic write removes the form that was pressed.
- **D4** Following a runner from the sheet says inside the sheet that it failed.

### Skull King

- **E1** Closing a round, starting to play and going back to the bids say that they failed, on the screen the person is then on.
- **E2** Choosing another pirate says inside its sheet that it failed.
- A score typed offline goes back to what it was, with the message the screen already has. The operator was given this case as the example.

### Talos

- **F1** Changing or deleting a task from the focus sheet says that it failed where it can be read with the sheet open.
- **F2** A task typed in the quick form comes back in the field when it could not be saved, as long as nothing else was typed.

## Defects the checks found on these screens

O4 does not cover them, because each one is wrong before or beside the message.

### Last Loop

- **G1** A refused undo of a punch brings the undo bar back, so it can be pressed again, unless the punch no longer exists.
- **G2** A refusal of the server reads as a sentence in each locale, never as « API 400 ».
- **G3** A punch that looked done, or a punch that looked cancelled, says that it failed on the tab opened since.
- **G4** The page of the organisers shows the latest failure alone, under its tabs, whichever tab is open, and does not scroll at 375 x 553, with a name of up to 120 characters in ordinary words. The name is whole, and written smaller past 40 characters, or in any refusal on a short phone, as `docs/features/last-loop-lepin/screens-fit/spec/spec.md` rules. 120 capital W in one word fit no size, and may scroll.
- **G14** On the race page, the page of a runner, the archives and the tabs of the organisers, runners, registrations, punches, events and editions that were never read are not announced as none. A count reads « — » or is left out, a list reads « Chargement… ». What was read once stays when a later read fails.
- **G15** With the finish prompt and a refusal on screen, every field of « Inscriptions » stays above « Enregistrer » at 375 x 553 and 667 x 375. This holds with wrong values too. The refusal of a save goes away once a setting changes. The name of a place or the address of an organiser is one once it is added, not while it is typed.
- **G16** An edition deleted by the organiser gives its place to the edition that becomes the current one. It does so at once when the list of editions was read, and with the answer of the server otherwise. Two deletions in a row never bring the first one back. An edition started at the same instant is neither deleted nor rescheduled.
- **G17** The line of the places on the card of a runner and the live feed wait for the passages and the places. The marks of the map and the kilometres do not wait. They are an estimate from the pace, as for a runner no place has seen yet, and a passage corrects them once read, so a refused read never empties the map on race day. The number of the loop of a finished race waits for its standings. « Inscriptions », the race page and the replay of an archived race read « Chargement… » until they are read.
- **G18** Two organisers who change different parts of one edition, or of its registration settings, at once keep both changes. The parts are each field, the track, each station and each organiser. It holds in both orders of arrival, and for the first save of the settings.
- **G19** When both change the same part, the later one is refused and writes nothing. One short sentence names the parts both changed, up to 40 characters of names, then counts the others, as « +3 ». In ordinary words it holds on one line at 375 px and at 320 px. The first name is never cut, so the one of a place with 80 letters may take two lines. What the organiser typed stays, the fields they did not touch take the saved values, and pressing the button again sends their change.
- **G20** The sunrise, the sunset and the order of the schedule follow the merged values. An edition that started meanwhile still refuses the change, and keeps its old name. The page then reads the edition again and shows it started.
- **G21** After a save, the form holds what was saved. A form nobody touched follows a newer read.
- **G22** A text field of Last Loop takes no text longer than the server does, and the slug made from the name of a runner is cut to what the server takes. With 30 places or 30 organisers, the button that adds one says that 30 is the most and is off. A merge that ends above 30 marks its tab and turns « Enregistrer » off until one is removed.
- **G23** A merged schedule that would end before it starts is said once, under the dates.
- **G24** A refused « Démarrer » leaves what the organiser typed. The race shows as started once the server says so.
- **G5** A long name stays inside the live feed, and clear of the lines of its row in the follow sheet.
- **G6** The follow sheet opens without the failure of a follow pressed in the list before. A refused waiver says so under « Signer », and at the bottom of the page when another tab is open.

### Borsouvertures

- **G7** On a phone held sideways, each setting stays beside its label, and the message of a refused sign-out moves nothing.

### Skull King

- **G8** Only a refused move of the table (E1) crosses screens. It leaves when the table moves, from any phone, or when the game is left. Any other failure is told only where the action was made.
- **G9** After a refused change, the pirate sheet draws again the pirate the table keeps, and the message stays until the next try.
- **G10** At 320 px wide, the labels of the pirate sheet are read in full.
- **G13** Skull King: a screen opened offline for the first time shows its cards and the lettering of its titles. The site serves its own fonts, so no font host sees the players, and keeps every card and both fonts from the first visit.

### Talos

- **G11** The failure message covers neither the close button of a sheet nor the quick form.
- **G12** A refused edit of a task gives back what was typed, while its row is still on the screen.

## Out of scope

- The text of a refused edit in Talos whose row moved to another group with its new date, or whose sheet was closed before the refusal. The message still says that it failed.

- Reads, which still wait for the network.
- The upload of a file, which is a plain `fetch` and already fails at once.
- The signature of the waiver chained after a registration in Last Loop. It hides its failure on purpose, and the next page shows the waiver unsigned.
- The colour chosen when joining a table of Archipel, when the network drops between its two requests. The seat is taken, and the colour is changed in the lobby.
