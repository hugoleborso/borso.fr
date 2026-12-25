# Every pragma screen fits

## Goal

A band member opens any screen of pragma and sees it whole. No text is there without a use, and none is longer than 80 characters. Nothing scrolls except one list of the same elements, down or sideways, at 375 x 667 and at 1280 x 720. The change is the smallest one that gets there. It keeps every datum and every action.

## Measured today

Measured in French with full data, on the local app, with `SCROLL_SCAN`. Each cell gives the value at 375 x 667, then at 1280 x 720. Pixels are content height, or content width when the row says sideways. "Passes" means the scan is quiet at that size.

### Screens the scan flags

| Screen | Content (375 ; 1280) | View (375 ; 1280) | What overflows |
| --- | --- | --- | --- |
| Song, Info | 1636 ; 2180 | 667 ; 720 | Two embedded players (660), notes (264), lineup (76), energy (64) |
| Song, Chords | 2175 ; 2026 | 667 ; 720 | The whole chart (1588). Tablature sideways on the phone, 622 in 285 |
| Song, Takes with a take open | 1810 ; 1756 | 667 ; 720 | The take list (634), then the player and its comments (604) |
| Song edit, Identity | 1411 ; 2037 | 667 ; 720 | The links (593 on the phone) under title, artist and Deezer fields |
| Song edit, Music | 4567 ; 3674 | 667 ; 720 | Every chart open at once, each with a text field (1746) and a preview (1889). Preview sideways, 622 in 235 ; 588 |
| New song | 696 ; passes | 667 ; 720 | One column of fields |
| Setlist entry sheet, Chords | 1663 ; 1568 | 344 ; 406 | The whole chart. Tablature sideways, 622 in 285 ; 454 |
| Concert, tab strip | sideways 625 ; passes | 343 ; - | Six tabs, on each view of the concert |
| Practice, tab strip | sideways 402 ; passes | 343 ; - | Four tabs, on each view of the practice |
| Concert, Setlist | 1308 ; 1224 | 667 ; 720 | Three setlist cards (255 each), not drawn as a list |
| Concert, Takes | 1117 ; 1060 | 667 ; 720 | One list per song |
| Practice, Takes | 1045 ; 1060 | 667 ; 720 | One list per song |
| Concert, Details | 953 ; 767 | 667 ; 720 | Friends (292), gear (104), venue (78) |
| Concert, Public page | 993 ; 909 | 667 ; 720 | Prize and message form (344), poster (134), QR button (44) |
| Concert, Registrations after a draw | 3792 ; passes | 667 ; 720 | Winner, title, draw button and search above the list (3023) |
| Concert, edit form | 924 ; 892 | 667 ; 720 | The form (537) under the concert header |
| Concert, audience vote panel | 1279 ; passes at 1195 | 667 ; 720 | Panel (250), standings (590), history (212) |
| Setlist, audience vote panel | 1306 ; passes at 1126 | 667 ; 720 | The same three sections |
| Gear, list | 1764 ; passes at 1468 | 667 ; 720 | Stage (280), holder tiles (150), list (1022). View strip sideways, 538 in 375 |
| Gear, item selected | 801 ; 748 | 667 ; 720 | Stage (280) and item card (334) |
| Setlist vote, closing | 3693 ; 3577 | 667 ; 720 | Kept songs (972) and left-out songs (1136) |
| Setlist vote, swipe mode | 1423 ; 1355 | 667 ; 720 | The card (240), then the songs already scored (477) |
| Tasks, everyone | 3813 ; 1953 | 667 ; 720 | One list per member |
| Mastery | 712 ; passes | 667 ; 720 | A heading (24) that repeats the tab |
| Account, Profile | 961 ; 985 | 667 ; 720 | Profile fields and the password form |
| Account, Notifications | 693 ; passes | 667 ; 720 | A heading that repeats the tab. 758 with the install banner |
| Account, Calendar while adding a fifth calendar | 880 ; 816 | 667 ; 720 | The form under the list of calendars |
| Catalog | sideways 844 ; passes | 375 ; - | Filter chips |
| Improvements | sideways 807 ; passes | 343 ; - | Filter pills |
| Add songs sheet | sideways 621 ; 621 | 375 ; 544 | Filter chips |
| Sketch | 671, sideways 1168 ; sideways 1168 | 667, 207 ; 808 | The timeline, and 4 px of page on the phone |
| Bar sheet | 719 ; 681 | 417 ; 479 | One long form |
| New bar sheet | 933 ; 875 | 417 ; 479 | The place search, then the same form |
| Task sheet, new and edit | 662 ; 612 | 477 ; 487 | One long form |
| Inspiration sheet, edit | 719 ; 814 | 469 ; 479 | Player and form |
| New inspiration sheet | 514 ; 514 | 469 ; 479 | One form |
| Member sheet | 489 ; 489 | 469 ; 479 | One form, 10 to 20 px too tall |
| Song scene | 3228 ; 2348 | 503 ; 590 | The chart. Tablature sideways on the phone |
| Setlist scene | 3428 ; 2514 | 416 ; 507 | The chart. Song strip sideways, 2374 in 247 ; 1128 |

### Screens that pass only because one list is discounted

Something other than the list scrolls away with it, or a second unlike list follows.

| Screen | Content (375 ; 1280) | View (375 ; 1280) | What moves with the list |
| --- | --- | --- | --- |
| Home, my part | 1118 ; 1076 | 667 ; 720 | Next-session card (191) and tabs (45) |
| Home, tasks | 1155 ; 1071 | 667 ; 720 | The same card and tabs |
| Band | 954 ; 938 | 667 ; 720 | A menu (391), then the band links (344) |
| Account, Sign-in | 838 ; 810 | 667 ; 720 | Passkeys (78), assistants to connect (259), assistants connected (80) |
| Concert, Tasks | 1957 ; 1513 | 667 ; 720 | A heading and the add button |
| Practice, Tasks | 1561 ; 1513 | 667 ; 720 | A heading and the add button |
| Concert, Registrations | 3648 ; 2844 | 667 ; 720 | A title, the draw button and the search |
| Setlist, Songs | 2211 ; 2095 | 667 ; 720 | The view tabs |
| Setlist, Line-up | 964 ; 916 | 667 ; 720 | The view tabs |
| Setlist, My part | 1426 ; 1334 | 667 ; 720 | The view tabs |
| Setlist vote, list mode | 2226 ; 2158 | 667 ; 720 | Two sentences, the target, two tab rows and the budget |
| Setlist vote, results | 1468 ; 1400 | 667 ; 720 | Two sentences, the target and the tabs |
| Song, Takes | 1194 ; 1140 | 667 ; 720 | The listen buttons and the song tabs |
| Audience vote page, round open | 975 ; 949 | 667 ; 720 | The countdown and a sentence |
| Streak sheet | 565 ; 589 | 550 ; 560 | The flame block above the member list |
| Sketch, inspiration picker sheet | 731 ; 731 | 538 ; 560 | The new-inspiration button |
| Take sheet | 594 ; 594 | 550 ; 560 | The player and the comment form |

### Texts over 80 characters

Counted without `{{placeholders}}`, as `scripts/pr/copy-length.core.ts` does. 27 French texts and 17 English ones are over the limit, 28 keys in all. `bars.outreachDefaultTemplate` and `sketch.drag.instructions` are exempt there and stay.

## Behaviours

"Pinned" means drawn in the children of `PageHeader`, which already keeps its room. The list under it is then the only thing that moves, and no new scroller appears.

**Names are never cut.** The name of a person, a bar, a song, a band or a gear holder, a page title and a key carry no clamp and no ellipsis. They wrap at a space or a hyphen, and what stands beside them gives way. A list may have rows of different heights. A page title takes as many lines as it needs, in a smaller size on the phone past 40 characters, and in the size of a text past 120. A word longer than its line breaks inside itself, so no word pushes a page sideways. An e-mail address breaks only before "@" or after a dot, a hyphen or an underscore. A closed select shows its chosen option over a native select, on two lines at most (behaviour 45). Deleting a member or a concert clears it from the bars and the practices, which then say "Non attribué" or "—". A page that has not read the server since says "ancien membre" or "séance supprimée", so the field never looks empty. A practice still names the concert it prepared once that concert is over. Only a long free text that opens whole in the text viewer is clamped.

**One field is the exception.** A one-line text field may hide the end of a value longer than itself, because the person edits it there and moves the caret. An e-mail address is not in that case in the bar sheet (behaviour 40), where one reads the address of someone else. The member's own address in the profile and the visitor's in the public sign-up stay in a one-line e-mail field, which keeps the browser's autofill.

Heights after the change are inferred from the measures above, so each behaviour is checked with `SCROLL_SCAN` at both sizes.

A video path starts signed in as `hugo`, in French, with the full data loaded. `CONCERT`, `SETLIST` and `SONG` are the ids that the data script prints. Each path is run at both sizes, and "scroll" means one wheel or swipe down to the end, then back.

### Shared pieces

1. **A text viewer.** A full sheet marked `data-text-viewer` holds one text and its close button, and nothing else. Its text is the only thing that scrolls. A long text elsewhere shows the lines that fit and opens this viewer on a tap. It serves song notes and chord charts (behaviours 3, 4, 6 and 7), and every free text drawn elsewhere (behaviours 33 and 34). One component, `ReadableText`, clamps and opens, and keeps the line breaks the member typed, and a test refuses a clamp in any other file.
   *Video path:* `/catalog/SONG?tab=notes`. Tap the notes, scroll, close.

2. **Filters behind one button.** Catalog, Improvements and the Add songs sheet show one filter button that names the current filter. It opens the existing `Menu` with every filter, and Improvements keeps its counts there. No filter row scrolls sideways at either size. On a wide screen Catalog and Improvements keep their wrapped chips. At 1024 px and more the catalog lays its songs in as many columns as fit, each at least 22 rem wide.
   *Video path:* `/catalog`. Tap the filter button, pick a filter. Then `/improvements`, the same.

### Songs

3. **Song page.** Five stacked tabs replace four: Info, Notes, Accords, Prises, Liens. Info holds energy, lineup and setlists, and the lineup scrolls alone when it does not fit. Past three listen buttons, the phone shows their logos alone, up to six per row. Notes shows the lines that fit and opens the viewer. Liens shows one embedded player at a time, chosen by a `SegmentedChoice` named after the provider, or by a select when the names do not fit on one line, and the player takes the room left, never under 120 px. The install banner is not drawn on this tab, so it never takes that room. The phone shows Modifier as an icon, with its name as accessible name. Title, listen buttons and tabs are pinned. `?tab=info|chords|takes` keep working. The i18n parity test names `catalog.viewTabInfo`, so that key stays.
   *Video path:* `/catalog/SONG`. Scroll, then tap Notes, Liens and the second provider.

4. **Song, Accords.** The tab shows the chart switcher, a select when its pills do not fit on one line, the transposition and the first lines of the chart, in the room left. A tap opens the whole chart in the viewer, at the chosen transposition. A tablature wider than the phone scrolls sideways only inside the viewer.
   *Video path:* `/catalog/SONG?tab=chords`. Scroll, tap the chart, scroll, close.

5. **Song, Prises.** The take list is the only thing that scrolls. A row says date, venue, length, author and the number of comments when there are any, and leaves out the song title, which the page already says. A take opens in the sheet the session page already uses, and `&take=<id>` opens that sheet. In the sheet the player is the `subheader`, the comment form is the footer, and only the comments scroll. This also fixes the take sheet of a session.
   *Video path:* `/catalog/SONG?tab=takes`. Scroll the list, tap the take with six comments, scroll the comments, close.

6. **Song edit and new song.** Title and artist share one row. The links and the Deezer track move to their own tab, Liens, beside Identité. There each link is one row with its delete button, without a player, and the links are the only thing that scrolls. Musique keeps its other fields, and the charts move to their own tab, Accords, which shows one chart at a time with the existing `ChordChartSwitcher`. The chord text field has a fixed height and scrolls like any text field. On Notes, the free notes take the height that is left and scroll the same way, so the page does not scroll. A button opens the preview in the viewer. Save stays in reach on every tab, and one save covers all of them. `?section=identity|music|notes|lineup` keep working.
   *Video path:* `/catalog/SONG/edit?section=music`. Scroll, tap Accords, tap the second chart, open the preview, close.

7. **Setlist entry sheet.** Accords behaves as behaviour 4 inside the sheet. On Line-up the heading and the button back to the song's line-up stay pinned over the members.
   *Video path:* `/setlists/SETLIST`. Tap the first song, tap Accords, scroll, tap the chart, close.

### Sessions

8. **Session tabs.** The strip is stacked, an icon over a short label, and no longer scrolls sideways. The six concert tabs read Setlist, Tâches, Prises, Détails, Public, Inscrits. The audience vote link and Modifier become two icon buttons beside the title, with their present names as accessible names, so the header loses a row on the phone. The line under the title reads "141 amis attendus" in French and "141 friends expected" in English, with its singular. Six stacked tabs were tried on the running page at 375 px, with "Page" in the place of "Public". They measured 343 in 343, each 54 x 44. The i18n parity test names `sessions.view.setlist`, so that key stays. `?view=` values do not change.
   *Video path:* `/sessions/CONCERT`. Swipe the strip sideways, then tap Public and Inscrits.

9. **Session, Setlist.** The setlists are one `ul` of cards, the only thing that scrolls. In the sheet that adds a setlist, the row for a new one stays pinned over the list. The open-setlist strip shows on this tab only.
   *Video path:* `/sessions/CONCERT?view=setlist`. Scroll.

10. **Session, Tâches and Prises.** The headings "Qui fait quoi" and "Prises enregistrées à cette session" go, because the tab says it. Their text stays as the accessible name of the list. The add button is pinned. The takes are one `ul`, each item a song with its takes. The row of a take leaves out the venue and the date, which the page already says.
    *Video path:* `/sessions/CONCERT?view=tasks`. Scroll, tap Prises, scroll.

11. **Concert, Détails.** The "Lieu" card goes, because the page title is the venue. Friends expected and gear stay. Friends are laid out in two columns. When the band outgrows the screen, the members are the one list that scrolls, and the gear stays in reach.
    *Video path:* `/sessions/CONCERT?view=details`. Scroll.

12. **Concert, Public.** A `SegmentedChoice` splits the tab in Affiche (poster, QR code, link to the page) and Lot et message (the form). The form fits the screen with the install banner too. Its message takes the height that is left and scrolls inside its field, and Enregistrer stays in reach.
    *Video path:* `/sessions/CONCERT?view=public`. Scroll, tap Lot et message, scroll.

13. **Concert, Inscrits.** The title goes. The search and the draw button share one pinned row. After a draw the winners are told by a tag on their row and by a pinned filter, as behaviour 4 of [`giveaway-winners`](../../giveaway-winners/spec/spec.md) describes. The registrations are the only thing that scrolls.
    *Video path:* `/sessions/CONCERT?view=registrations`. Draw, scroll.

14. **Concert edit form.** Venue and capacity share one row, and the friends expected per member sit in two columns. The session tabs are hidden while the form is open, and Save and Cancel are pinned at the bottom.
    *Video path:* `/sessions/CONCERT`. Tap Modifier, scroll, cancel.

15. **Gear.** On the phone the three tabs are Scène, Matériel and Pistes. Scène holds the stage and its view buttons, which wrap. Matériel holds the holder tiles, pinned, and the list. On the phone, picking an item opens the full screen with its card (behaviour 49). On a wide screen the card shows beside the stage. The two rows of buttons on the stage never meet. A note over two lines is clamped and opens whole in the text viewer. On a wide screen the stage, the tiles and the tabs are pinned, and only the list scrolls.
    *Video path:* `/sessions/CONCERT/gear`. Scroll, tap Matériel, scroll, tap an item.

16. **Audience vote panel**, for a concert and for a setlist. Three tabs: Vote (panel and open button), Classement (standings), Tours (history). In each, the list is the only thing that scrolls. "En ouvrir un donne trente secondes à la salle" goes, because the button says thirty seconds.
    *Video path:* `/sessions/CONCERT/audience`. Scroll, tap Classement, scroll, tap Tours.

17. **Audience vote page.** The countdown and the suggest button are pinned and the songs scroll. The two sentences `audience.tapToVote` and `audience.suggestHint` go.
    *Video path:* run `open-round.sh`, open `/vote/CONCERT`. Scroll, vote, tap again.

### Setlists

18. **Setlist page.** The view tabs are pinned on Songs, Line-up and My part. The list or the grid under them is the only thing that scrolls. On Line-up the heads of the members stay pinned over their columns.
    *Video path:* `/setlists/SETLIST`. Scroll, tap Line-up, scroll, tap Ma partie, scroll.

19. **Setlist vote.** The sentences `voting.howItRunsScore`, `voting.howItRunsClose` and `voting.votingNowHint` go. The target "Combien de chansons ?" moves to the Résultats tab, above the ranking it cuts. Tabs, budget and mode are pinned over the list. Swipe mode shows the card alone and fits. The songs already scored stay in Liste, with their points.
    *Video path:* `/setlists/0000006c-0000-4000-8000-000000000003/vote`. Scroll, tap Balayage, scroll, tap Résultats.

20. **Closing a vote.** Two tabs with their counts, Gardées and Écartées, each with one list. A long title wraps on as many lines as it needs, and the buttons of its row take a line of their own on the phone. The confirm button and the over-target line stay visible on both. A finger on a row scrolls its list, and only the grip drags it.
    *Video path:* the same URL. Tap the close-vote button in the header, scroll, tap Écartées, scroll.

### Practice mode

33. **Practice mode.** The song starts under the pinned header, never behind it. Its takes are the only thing that scrolls. They always keep room for at least one whole row, and "Ensuite" never covers anything. The note and the transition note show two lines and open whole in the text viewer. On a screen under 768 px high, or a phone under 840 px with a line at the top, they stand side by side on one line each, so they give way before the takes. The labels of Accords and Note then stand beside their button. On a computer under 768 px high, one line at the top never starts a scroll on the page of a song, nor on practice mode from 608 px high: they close their gaps by the height of that line. Under 608 px high, or under 704 px with a line at the top (the install offer, the offline line or a refusal), or on a phone under 752 px with one, a screen is low: the heading of the takes is left to screen readers, and the cover, the title and the header are smaller. On a phone, a long title on any other page, the space around an empty state and the gaps of the page of a song shrink too, and those of the account on any low screen. The room of a notch and of the bar at the bottom is judged from 693 px high, the page of an iPhone mini in enlarged display (320 x 693), the lowest known with both. "Ensuite" shows whole at 375 x 553 and at 320 x 568, with one line at the top too, for names of the usual length. When long names of the song, the artist and the next song together take more lines than such a low screen has, a second line or sentence at the top or a phone held sideways leaves no room, the page scrolls, and "Ensuite" is whole above the buttons at its end. The same holds for the page of a song and for the vote in Balayage: at any height, when the room left is too low for what they show, the page scrolls and its end is whole above the buttons, from a finger that starts anywhere. The chart preview keeps room for several lines at any height, so at 375 x 667 Accords may scroll with a line at the top, or when the names of the song and the artist together take more than four lines. On a phone held sideways, a pinned header scrolls away with its page, on every page, so what it would hide can be read. So does a pinned header on a phone that leaves less than 220 px between it and the bottom of the screen, such as the home page at 320 x 568 under a long setlist name. The setlist stage scrolls too, and its bar to change song never leaves the screen.
    *Video path:* `/sessions/00000074-0000-4000-8000-000000000001/practice`. Scroll the takes, tap the note.

### Free texts, scenes and boards

34. **A free text in a row shows two lines at most.** A tap on it opens it whole in the viewer, and a tap elsewhere on the row still opens the row. The rule covers the notes and transitions of a setlist, Ma partie, inspirations, improvements, take comments, sketch clips, and the models and notes of the gear.
    *Video path:* `/setlists/SETLIST`. Tap a note, close, tap the row under it.

35. **Song scene and setlist scene.** Charts that do not fit on one line are picked in the same select as on the song page, in the colours of the stage.
    *Video path:* `/catalog/SONG/scene`. Pick another chart.

36. **Bars, kanban.** The page is still at 1280, and each column scrolls its own list of bars under its heading.
    *Video path:* `/bars` at 1280. Tap Kanban, scroll one column.

37. **Setlist order.** The energy curve, its button and the totals are pinned. Only the rows scroll.
    *Video path:* `/setlists/SETLIST/order`. Scroll.

38. **The concert ticket of the public landing is an exception.** The operator designed it with care and keeps it as it was (2026-12-23). The poster stays large and the page may scroll under it. This change leaves the ticket, with and without a poster, as it is in production. Only while the notice of a failure shows does the ticket without a poster give up the height of that notice.
    *Video path:* `/`, signed out, with a poster. Nothing changes.

39. **Free slots.** One short line in the header counts the calendars that are missing. It opens a sheet with one list that says who and why. The slots are the only thing that scrolls.
    *Video path:* `/sessions/slots`. Scroll, tap the line, close.

40. **Bar sheet, Contact.** The e-mail shows whole, on as many lines as it needs. Phone and e-mail each take a row. Enter still saves, and what is not an address is still refused.
    *Video path:* `/bars`. Tap a bar, tap Contact.

41. **Mastery table.** Six members show whole at 375 px, score fields included. The table never slides sideways.
    *Video path:* `/members?view=mastery`.

42. **Calendar address field.** The placeholder is `https://…/basic.ics`, which fits the field.
    *Video path:* `/account?view=calendar`. Tap the add button.

### Home, band, account

21. **Home.** The next-session card and the tabs are pinned, and the list scrolls. The card keeps its content and tightens its spacing on the phone. The next concert reads whole, its date without the year when it is less than a year ahead.
    *Video path:* `/app`. Scroll, tap Tâches, scroll.

22. **Band.** Two pinned tabs, Groupe (the menu) and Liens (the band links with their add button).
    *Video path:* `/band`. Scroll, tap Liens, scroll.

23. **Tasks, Tout le monde.** One member at a time. A pinned row of avatars, each with its open count and at least 44 px wide, picks the member. "Non assignées" is one of them. The row wraps and does not scroll. The chosen member's tasks are the only list.
    *Video path:* `/tasks?view=everyone`. Scroll, tap the second avatar, scroll.

24. **Mastery and account headings.** "Matrice de maîtrise" and each account section heading that repeats its tab go. Mastery and Alertes then fit, with the install banner too.
    *Video path:* `/members?view=mastery`. Scroll. Then `/account?view=notifications`, scroll.

25. **Account, Profil and Connexion.** The password form moves to a sheet opened by "Changer le mot de passe". Connexion gets three choices: Connexion rapide (passkeys), Connecter (the assistants and their commands to copy) and Connectés (the assistants with access, and Révoquer). Each shows one list.
    *Video path:* `/account?view=profile`. Scroll, open and close the password sheet, tap Connexion, scroll, tap Connectés.

26. **Account, Calendrier.** Adding a calendar opens the address form in a sheet. The calendars stay on the page.
    *Video path:* `/account?view=calendar`. Tap the add button, scroll, close.

### Sheets

27. **Bar sheet.** Three tabs in the `subheader`: Bar, Contact, Notes. A new bar opens on the place search as a first step, with a button to skip it and type the name. One save covers the three tabs. The OpenStreetMap credit stays.
    *Video path:* `/bars`. Tap a bar, scroll, tap Contact, close. Tap the add button, scroll.

28. **Task, member and streak sheets.** They fit without tabs. In the task sheet, the linked song and the linked session share one row, and assignees wrap in a tighter block, the one list that scrolls when the band is large. In the member sheet, first name and colour share one row, and "(hex)" goes from the label. The flame block of the streak sheet is its `subheader`, so the members scroll alone once they do not fit.
    *Video path:* `/tasks`. Open a task, scroll, close. Then `/members`, open a member, scroll.

29. **Inspiration sheets.** Two steps: Morceau (title, artist, YouTube link), then Passage (player, start, end, note). Editing opens on Passage, with Morceau one tap away. In the sketch picker, the new-inspiration button moves to the `subheader` and the list alone scrolls.
    *Video path:* `/inspirations`. Tap an inspiration, scroll, tap Morceau, scroll, close.

30. **Sketch page.** The page loses 4 px of spacing on the phone and no longer scrolls down. A page keeps room for its bottom buttons once, never a second time under it. The timeline is product choice 18.
    *Video path:* `/compos/0000006f-0000-4000-8000-000000000001/sketch`. Scroll down.

43. **A sheet with a text field never scrolls.** The field takes the room that is left and scrolls inside itself while one edits. Everything beside it keeps its height. The rule sits once in `styles/tokens.css`, for every sheet that holds a text field of several lines, the notes of a new task and the transition sheet at 1280 included. The new task never scrolls, at 320 x 568 and under a refusal too. Under 656 px high, the headings of the assignees, the status, the song and the session are left to screen readers, and the notes give way down to one line. The assignees, the one list of the sheet, show whole at 320 x 568 with four members, and scroll inside themselves only when the refusal tells more than one text. On a phone held sideways no sheet with that many fields can show whole, and it scrolls. The no-scroll rule holds at 375 by 667 and at 1280 by 720 pixels (`docs/standards/05-frontend-architecture.md`, *Product invariants*), so a phone held sideways asks only that everything can be reached at the end of the scroll, from a drag that starts anywhere.
    *Video path:* `/tasks`. Tap the add button, fill the notes with thirty lines, scroll them.

44. **Long names.** Every screen but the concert ticket (behaviour 38) fits, with the install banner too, when a song, an artist, a venue, a setlist, a bar, a gear item or a prize has a name of up to 60 characters, and a member or an agenda one of up to 24. A name is made of words in lower case with their usual capitals. One all in capitals, or of wide letters without a space, takes more room and counts as a longer name. In production the longest are 51 for a song title and 5 for a first name (read on 2026-12-23). The names of agendas were not read, because the reader is refused that table. A longer name still shows whole, and the page may then scroll. The field limits do not change, because a shorter one would refuse what a member can type today.
45. **A closed select shows two lines at most.** The names it holds are whole in its open list, so this is the one place besides a text field where a name may lose its end.
46. **A refused save says so over the sheet.** The one failure notice of the application says it, in words and in both languages, over an open sheet too, as behaviour 8 of [`december-quality-pass`](../../december-quality-pass/spec/spec.md) describes. It never shows a method and a status such as "update 400". It replaced the message this pass had put inside each sheet, when the two branches were merged. Its opened details cover the top of the screen, so the sheet under them keeps its size.

47. **Two buttons give way on a phone.** On the Info tab of a song, "Modifier" and "Ouvrir l'esquisse" show their icon alone and keep their name for a screen reader.

48. **A song in many setlists.** The Info tab names the setlists of the song in one sentence while their names hold in 60 characters, commas included. A setlist without a name reads "Setlist sans titre". Beyond, it says how many, such as "Dans 5 setlists" or "Dans 1 setlist", and a tap opens a sheet that lists them all by name.
    *Video path:* `/catalog/SONG`, a song in two setlists of 60 characters. Tap the line, scroll, close. Then a song in two setlists with short names.

49. **The stage in full screen.** An expand icon named "Plein écran" sits on the stage, at the top left. A tap makes the stage cover the whole screen, notch included, in portrait and in landscape. The header, the tabs, the list and the navigation leave. Câbles, Noms, Musiciens and the seven views stay. On a stage too narrow for one row, Câbles, Noms and Musiciens wrap onto a second one. The icon is absent where the 3D cannot be drawn.
    - **Picking on a phone.** In portrait and in landscape, picking an object on the stage or in a list opens the full screen with its card, under the stage or beside it. The close icon of the stage, the close icon of the card, Escape and the back gesture all return to the page as it was, except that a layer turned on or off there stays so. When the icon opened the full screen, closing the card stays there, and leaving keeps the layers, the view and the object chosen. Two quick touches count as one, to open as to leave. A touch that begins in the half second after leaving by a button or Escape never reaches the page behind.
    - **Picking on a wide screen.** The card stays beside the stage, on the page.
    - **The card.** It never scrolls. Only its "Relié à" list does, and it keeps at least one whole row. The longest text is one of 60 characters, as in behaviour 44, and a longer one may cut the row. One case is accepted below that, with every text at its longest: in a landscape of 375 px high or less, or a portrait of 630 px high or less, the bottom of the row's model line can be cut. On a low screen the note and the model stop at one line, and an eye opens the whole text. In the "Relié à" list the model then stands under the name. The edit sheet opens over the stage and fits without scrolling. Escape closes the sheet alone, also while a save runs.
    - **The views.** Each view keeps its subject whole at any shape of the frame. The camera backs off until it fits, so a view may show more floor and ceiling. Nothing on the stage stands between the eye and the guitar in the view Guitare. A stage turned by hand stays as it was left.
    - **The names.** The name of the object picked shows whole, on several lines if it must, inside the frame and never under a button. Where the buttons leave no room for it, it is not drawn, and the card says it. Any other name that would fall under a button is not drawn.

    *Video path:* `/sessions/CONCERT/gear`. Tap the expand icon, tap Batterie, tap Noms, tap an object, close its card, turn the phone, close. Then tap Matériel, tap an item, close its card. Then the same, closing with the back gesture.

### Texts

31. **Unneeded texts go.** Besides those named above: `catalog.chartInstrumentsHint`, replaced by a chip "Tous" that is pressed when no instrument is chosen, and `setlist.addSongsFooterHint`. `catalog.chordsTextLabel` becomes "Accords et paroles". `bars.outreachPlaceholdersHint` becomes one line that names the three placeholders and says they are filled in. That makes 15 texts, not counting the long ones below.
    *Video path:* `/catalog/SONG/edit`. Tap Accords.

32. **No text over 80 characters**, in French and in English. `auth.recoverIntro` and `setlist.addSongsFromSetlistsHint` are deleted. The other 26 keys are shortened to the French below, and the English follows the same sentence. `LONG_BY_DESIGN` gains no entry.
    *Video path:* `/recover`, signed out. Then `/sessions`, delete a session, cancel.

| Key | New French text |
| --- | --- |
| `account.calendarFeedInvalid` | Adresse illisible. Colle celle qui commence par https:// ou webcal://. |
| `account.calendarFeedRemoveQuestion` | Retirer {{name}} ? Il faudra son adresse secrète pour le reconnecter. |
| `account.calendarFeedsFull` | {{count}} agendas, c'est le maximum. Retires-en un pour en ajouter. |
| `catalog.lastSaveFailed` | Enregistrement échoué. Le morceau est affiché tel qu'il était avant. |
| `compos.deleteConfirm` | Supprimer la compo et ses pistes ? Morceau et inspirations restent. |
| `crash.body` | Recharge la page. Si l'erreur revient, vide la copie stockée. |
| `freeSlots.bandCalendar.steps.addAccount` | Dans Réglages, Calendrier, Comptes, ajoute le compte Google du groupe. |
| `sessions.delete.confirm` | Supprimer cette session ? Ses setlists sont gardées. |
| `sessions.noSetlists` | Pas encore de setlist sur cette session. |
| `sessions.registrationRemoveConfirm` | Retirer {{name}} ({{email}}) ? |
| `sessions.registrationWithSongRemoveConfirm` | Retirer {{name}} ({{email}}) ? Son morceau reste. |
| `setlist.delete.confirm` | Supprimer « {{name}} » de toutes les sessions qui la jouent ? |
| `setlist.failure.songDefaults` | Défauts du morceau non enregistrés. Vérifie la connexion et réessaie. |
| `setlist.failure.attach` | Unchanged in French (78). In English, "Setlist not attached. Check the connection and try again." |
| `setlist.lineupEmpty` | Aucun line-up. Ouvre un morceau pour en créer un. |
| `sketch.deleteLaneConfirm` | Supprimer cette piste et ses extraits ? Les inspirations restent. |
| `voting.closeOverTarget` | Trop de chansons, à cause d'égalités. Retire celles en trop. |
| `audience.standingEmpty` | Rien à voter pour l'instant. |
| `takes.recording.denied` | Micro refusé. Autorise-le dans le navigateur, ou importe un fichier. |
| `takes.recording.interrupted` | Coupé au verrouillage du téléphone. Le début est gardé comme prise. |
| `takes.recording.quotaExceeded` | Stockage plein, prise non gardée. Télécharge-la pour ne pas la perdre. |
| `takes.recording.queueFailed` | Prise non stockée ici. Télécharge-la pour ne pas la perdre. |
| `takes.recording.unplayable` | Le groupe ne pourra pas relire ce format. Télécharge la prise. |
| `install.steps.openInSafari` | Copie l'adresse et ouvre-la dans Safari, le seul à pouvoir installer. |
| `practice.notOffered` | Disponible le jour de la répétition, avec au moins un morceau. |
| `consent.scope` | Il pourra lire et modifier les données du groupe, en ton nom. |

## Product choices

1. **The top of a page stays in place and the list slides under it.** Rejected: hiding the next-session card or the vote budget once the list moves. You would lose the thing you compare the list with. The cost is fewer rows visible at once on a phone.
2. **A song has five small tabs, not four.** Rejected: keeping notes and players under Info behind buttons. Notes are read at rehearsal, so they get one tap and not two.
3. **You see one embedded player at a time.** Rejected: two smaller players. Two players take 660 px today, more than the whole phone screen shows under the title. In the edit form the links have no player, because you go there to change them.
4. **The chart in the song page is a preview, and a tap shows it whole.** Rejected: pages of a chart with arrows. A chart cut in pages breaks verses in two.
5. **A take opens over the list.** Rejected: the player pinned above the list. Its comments would leave room for one or two takes.
6. **The audience vote and Modifier are icons beside the concert title.** Rejected: the two worded buttons on their own row. That row takes space from every tab of the concert.
7. **"Public" replaces "Page publique".** Rejected: keeping the long label and a strip that slides, which hides Inscrits off the screen.
8. **Gear opens on the stage on a phone.** Rejected: opening on the list. The stage is what you see first today.
9. **The number of songs to keep is set in Résultats.** Rejected: leaving it above the voting list. It takes 68 px there, and you do not need it to give points.
10. **Swipe mode shows the card alone.** Rejected: a third tab for songs already scored. Liste already shows them with their points.
11. **Everyone's tasks show one person at a time.** Rejected: one merged list with a name on each row. It hides how much each person has left, which the count on each avatar shows.
12. **Assistants to connect and assistants connected are two views.** Rejected: one merged list. A connected assistant carries the name it gave itself, so it cannot be matched to a row with a command.
13. **Filters sit behind a button that names the current one.** Rejected: two lines of chips. Improvements has too many filters for two lines at 375 px.
14. **A new bar starts with the search.** Rejected: the search as a fourth tab. Most of the form is filled in by the search, so it comes first.
15. **The swipe hint on the vote card stays.** Rejected: deleting it. Nothing else on the card says that left means pass.
16. **The empty "no setlist" text no longer explains the two buttons below it.** Rejected: a shorter explanation. The buttons already say it.
17. **On stage, the scene is the viewer of the chart.** You keep zoom, transposition, automatic scroll and the strip of songs, and nothing changes there. The chart carries `data-text-viewer`. Rejected: a bare chart with a close button, which would take those controls away while playing.
18. **The sketch timeline keeps sliding sideways.** You slide to reach the end of the song. Rejected: the whole song in the width, where a short clip becomes too narrow to grab. It is the one named exception to the no-scroll rule in this app.
19. **In practice mode the notes give way first.** Rejected: one line each on every screen. A tall phone has room for two.
20. **A scene picks its chart in a select.** Rejected: the strip that slides sideways. It hides the charts past its edge.
21. **The field of a sheet scrolls, not the sheet.** Rejected: the whole sheet scrolling with a long note. It carries the title field and the choices away.
22. **A note in a row stops at two lines.** Rejected: the whole note in the row. One long note pushed every other row off the screen.
23. **Each kanban column scrolls on its own.** Rejected: the page scrolling with the longest column. It carries the headings away.
24. **The public message stops where the room ends.** Rejected: a page that scrolls to the end of the message. It pushes the sign-up button off the screen.
25. **A bar's e-mail wraps.** Rejected: one line that hides the end of the address, and with it the domain.
26. **The mastery table narrows its columns.** Rejected: a table that slides sideways, which hides the last members.
27. **Missing calendars are a count that opens a list.** Rejected: one sentence per member above the slots. With six members they left room for one slot on the phone.
28. **The energy curve stays while the rows move.** Rejected: the curve scrolling away. You reorder to change its shape, so you need it in view.
29. **A shorter example address.** Rejected: the full Google address, cut by the edge of the field.

## Out of scope

These screens conform at both sizes and are not touched, apart from the shared texts and strips named above.

- Pages: login, password recovery, vote gate, vote page with no round, add a song (empty and with results), song edit lineup, sessions, practice songs, practice details, gear Pistes, setlists, closed vote, bars list, compositions, my tasks, members, instruments, account calendar, account language, assistant consent, not found.
- Sheets: QR code, new practice, new concert, confirmation, new setlist, outreach message, improvement, band link, new composition, rename composition, new member, instrument, gear item (new and edit), choose songs, attach a setlist, practice song list, practice note, transition note, setlist entry Info, setlist entry Line-up, lineup editor, take upload, microphone refused, sign-up, suggest a song, remove a registration, sketch clip, band calendar guide, install steps.
- Not measured: setlist line-up cell sheet, passkey name sheet, a recording in progress, a real assistant request, a landing with a poster, take playback, PDF and image charts, crash screen, offline banner. The sheet that follows a sign-up is switched off in the code. The implementation scans those it can reach.
