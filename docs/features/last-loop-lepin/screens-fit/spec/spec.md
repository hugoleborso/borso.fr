# Every Last Loop screen fits the screen it opens on

## Goal

A runner, a spectator or an organiser opens any screen and sees it whole, with no text they could do without. Two rules apply. No text is unnecessary or long. Nothing scrolls except one list of the same elements, or a long text opened on purpose in its own viewer.

The change is the smallest one that makes each screen fit. No data and no action disappears. No tap target goes under 44 px. No overflow is hidden.

## Measured today

Measured on 2026-12-22 and 2026-12-23 on the local app, in French, with a full edition (24 solo registrations, 4 relay teams, the longest names). Each cell is the height of the content in pixels. The view is 667 px high at 375 px wide and 720 px high at 1280 px wide. "Fits" means no taller than the view.

Signed-out screens were measured with the Google button, as in production, without the local test sign-in form.

"Unlike sections" marks a screen the scroll scan accepts only because it discounts one list. It holds several sections, so it breaks the rule.

| Screen | 375 x 667 | 1280 x 720 | What overflows |
| --- | --- | --- | --- |
| Home, shotgun open | 1155 | 944 | Title, date, seats, prices, map and figures stacked |
| Home, before the opening | 1135 | 912 | The same, with the countdown |
| Home live, Carte, both course tabs | 1069 | 3723 | Phone: course card, runner card and punch button. Desktop: three unlike columns |
| Home live, Coureurs | 1631 | 3723 | One list, but the whole page moves with it |
| Home live, Fil | 3750 | 3723 | One list, but the whole page moves with it |
| Home, race over | 1101 | 3851 | As in live |
| `/archives` | 2333 | 1408 | Page title and edition cards |
| `/archives/<edition>`, Carte | 1205 | 3754 | Banner, race card, runner card and replay bar |
| `/archives/<edition>`, Coureurs | 755 | 1263 | Banner and replay bar around the list (6 runners) |
| `/archives/<edition>`, Fil | 1272 | 1263 | One list, but the whole page moves with it |
| `/reglement` | 2617 | 1707 | Legal text inside the page frame |
| `/confidentialite` | 2752 | 1769 | Legal text inside the page frame |
| Unknown address | 737 | 726 | Picture and footer |
| `/compte`, sign in | 744 | fits | Two titles above the form |
| `/compte`, create an account | 822 | 736 | The same, with one more field |
| `/compte`, new password asked | 851 | 766 | The same, with one more field |
| `/paiement`, signed out | 744 | fits | The sign-in panel |
| `/shotgun`, signed out | 1399 | 1246 | Shotgun card and the whole sign-in panel |
| `/shotgun`, signed out after a click | 1509 | 1356 | Receipt, shotgun card and sign-in panel |
| `/shotgun`, signed in with a click to claim | 1163 | 1039 | Receipt and shotgun card |
| `/shotgun`, solo form | 1481 | 1210 | Card, form and waiver |
| `/shotgun`, relay form | 1596 | 1325 | The same, with the team name |
| `/shotgun`, before the opening | 1041 | 907 | Card and form |
| `/shotgun`, already registered | 829 | fits | Shotgun card above the status |
| `/e/<code>`, signed out | 861 | 797 | Roster and sign-in panel |
| `/e/<code>`, join form | 1425 | 1232 | Roster, form and waiver |
| `/e/<code>`, team full | 832 | 746 | Title, roster and message (unlike sections) |
| `/compte`, confirmed solo | 868 | 812 | Registration and account cards |
| `/compte`, confirmed captain | 928 | 872 | The same, with the team link |
| `/compte`, transfer declared | 678 | fits | The same |
| `/paiement`, transfer declared | 879 | 797 | Ticket, transfer rows and links |
| `/paiement`, waiver unsigned | 1125 | 992 | Ticket, transfer rows, waiver and links |
| `/paiement`, relay captain | 945 | 863 | Ticket, transfer rows and links |
| `/paiement`, waitlisted | 786 | fits | Ticket and links |
| `/recu` | 862 | fits | Receipt rows |
| `/equipe`, full team | 726 | fits | Roster and summary (unlike sections) |
| `/equipe`, free seats | 765 | fits | Roster and invitation link (unlike sections) |
| `/r/<runner>`, solo, live | 836 | 725 | Header, position and loop times |
| `/r/<runner>`, relay, live | 868 | 725 | The same |
| `/r/<runner>`, race over | 824 | 729 | The same |
| Admin, Pointage, grid | 917 | 789 | Admin bar, tabs, ticket and tiles |
| Admin, Pointage, keypad | 897 | 973 | Admin bar, tabs, ticket and keys |
| Admin, Pointage, every runner out | 742 | fits | The prompt that ends the race |
| Admin, Coureurs | 1995 | 1836 | Runner list and add form |
| Admin, DNF | 3682 | 2948 | Three lists |
| Admin, Corrections | 2044 | 1827 | One list, but the whole page moves with it |
| Admin, Corrections, one runner open | 2637 | 2160 | The same |
| Admin, Inscrits | 6298 | 4101 | Registration list and password card |
| Admin, Inscriptions | 1847, and 420 px wide | 1619 | Every setting on one page |
| Admin, Configuration, before the race | 1727 | 1238 | Edit form and create form |
| Admin, Configuration, race started | 1209 | 957 | Edition card and create form |
| Admin, no edition | fits | fits | Tab strip scrolls sideways, 837 px in 375 |

Three more facts were measured.

- The tab strip scrolls sideways on every admin tab at 375 px, 837 px in 375.
- On the relay form at 375 px, the birth date calendar opens from 475 to 767 px, so its last 100 px fall below the screen.
- On `/shotgun`, a typed emergency contact is gone after opening "Lire le règlement" and going back.

## Behaviours

Heights below are budgets. They are inferred from today's measured parts, not prototyped. The acceptance check for each behaviour is the same. At both sizes the page itself does not scroll, in height or in width, and the last button is visible on opening.

### Every page

1. **Frame.** The page is exactly as high as the screen. The header stays at the top and, on a phone, the navigation at the bottom. Only the region a behaviour names can scroll. The footer is gone and its "Confidentialité" link sits in the header, left of the language button, on every page. This gives back 62 px on every screen. The link fits at 375 px beside the "Live" badge (measured with the link injected in the header, no overflow). From 768 to 1279 px the badge leaves the header, because the tab "Live" stands beside it, and under 1024 px the tabs lose their icons, so the organiser's link fits too. The test "links the privacy policy from the footer" in `App.test.tsx` changes with it.
   *Video path.* `/r/nobody`, any data. Open, try to scroll, tap "Confidentialité".

2. **Legal texts.** `/reglement` and `/confidentialite` open in a text viewer marked `data-text-viewer`. It holds the title, a 44 px close button and the text, and nothing else. The text is the only thing that scrolls. The wording stays word for word. The version line and the English translation of the waiver stay inside the text. From a form, the viewer opens above it, and closing shows the form with everything typed still there. Opened from its address, it closes to the home page. The level-one heading "Politique de confidentialité" stays, because a test reads it.
   *Video path.* `/shotgun`, signed in without a registration. On "Mes infos", type an emergency contact, tap "Dossard", tap "Lire le règlement", scroll the text, close, tap "Mes infos", see the typed name.

3. **Unknown address.** The picture and gaps shrink so that the title, the message and the button fit.
   *Video path.* `/xyz`. Open, try to scroll.

**Names.** The name of a runner, a team or a station, a caption and a note are never cut. They wrap at a space or a hyphen, on as many lines as they need, and what stands beside them gives way. Rows of one list may have different heights. A name of more than 40 characters is written smaller where the screen has no list to scroll. On a short phone, a refusal shown to the organiser is written smaller whatever the name. The receipt keeps one size, because its rows are 15 px already, and so do the runners offered in the relay sheet, which are a list. The position line measures its names in the page. When a word would break, or a name would need more than four lines, only the points around the runner show their name and time. The others keep a smaller mark, and their name and time for screen readers, and give their width to the names shown. A word is never broken there, up to ten stations at 375 px, unless two very long words stand side by side.

### Home and race

4. **Home before the race.** On a phone, the title and the date ticket stay on top. Two tabs follow, "Shotgun" and "Tracé". "Shotgun" holds the seats, prices on one line, the opening time or countdown, and the button. The word "Shotgun" is on its tab on a phone, so the card draws it as a title only on desktop. "Tracé" holds the course card and its figures, and the map takes the height left. On desktop both sit side by side. The title goes on one line, without the second copy of the logo already in the header.
   *Video path.* `/`, registration data. Open, try to scroll, tap "Tracé".

5. **Live race and race over.** On a phone, "Carte", "Coureurs" and "Fil" stay. In "Carte", the course card gets a third tab, "Coureur", beside "Carte" and "Dénivelé". It holds the card of the runner in focus: the name, the position line, and the expected time and margin at the finish, on one row. The next station is the one in rust on the position line and is named nowhere else. A figure without a value is not drawn, so the card has none once the race is over. Tapping a marker opens this tab. "Pointer ma boucle" stays visible under the card in all three. The map takes the height left, about 227 px. The credit of the map is folded behind its button. On the profile, a runner past the expected end of the loop stays on its end. In the lists, a finisher shows a mark and the loop, "B5", and a screen reader hears "Finisher · B5". In "Coureurs" and "Fil", only the list scrolls, and an empty list is not drawn. On desktop the three columns are as high as the screen, and the runner list and the feed each scroll inside their own column. The ids `live-tab-*` stay.
   *Video path.* `/`, live data, signed in as a runner. Open, try to scroll, tap a marker, tap "Coureurs", scroll the list.

6. **Archived race.** It follows the live race. The banner stays on top and the replay bar at the bottom. On a phone, the bottom navigation is hidden on this screen, through the existing `data-hides-bottom-navigation`. The map is about 188 px high on a phone (measured), with the caption of the replay on its own row. The loop, the time to the top and the runners in the race take one line there, so that the card of a runner fits above the replay bar. The last caption names a single finisher. From two on it gives their count, and "Coureurs" gives their names.
   *Video path.* `/archives/lepin-2026`. Open, try to scroll, press play, tap "Fil", scroll the list.

7. **Archives.** The title and the count stay in place. The edition cards are one list, the only thing that scrolls.
   *Video path.* `/archives`, six archived editions. Open, scroll the list, see the title stay.

8. **Runner page.** The name is smaller and the status badge sits beside it. The loop times are the only thing that scrolls.
   *Video path.* `/r/<runner>`, live data, a solo then a relay. Open, scroll the loop times.

### Sign-in and registration

9. **Sign-in panel.** Its two titles go and its gaps tighten. Sign in, create an account and the new password each fit. It serves `/compte`, `/paiement`, `/shotgun` and `/e/<code>`. The test ids `google-sign-in-button` and `password-sign-in-submit` stay.
   *Video path.* `/compte`, signed out. Open, tap "Créer un compte", try to scroll.

10. **Shotgun, signed in.** Two tabs, "Dossard" and "Mes infos". "Dossard" holds the card, the solo or relay choice with its price, and the waiver on one row right above one button. "Mes infos" holds the fields two per row and the team name for a relay. The waiver is ticked at each registration, so it never counts as a gap of "Mes infos" and never chooses the opening tab. While it is unticked, the button says so. The screen opens on "Mes infos" while something is missing, and on "Dossard" once complete, so a runner whose profile is saved ticks and taps, as before. In "Dossard", the button reads "Compléter mes infos · 3" while three things are missing, and opens "Mes infos". Typed values survive a change of tab. The calendar opens whole inside the screen. The test ids `runner-profile-form`, `form-gaps` and `shotgun-full` stay.
    *Video path.* `/shotgun`, registration data, signed in without a registration. Open, try to scroll, tap "Relais", tap "Dossard".

11. **Shotgun, signed out.** The screen shows the card, the choice, the button and one "Se connecter" button. That button replaces the card with the sign-in panel, which has a back button that returns to the choice and the team name already typed.
    *Video path.* `/shotgun`, signed out. Open, try to scroll, tap "Se connecter".

12. **Shotgun after a click.** The shotgun card leaves the screen. Signed out, the screen shows the rank, the time left and "Se connecter". Signed in, it shows the same receipt and the button that claims it. Several clicks form one list, the only thing that scrolls. The test id `unclaimed-request` stays.
    *Video path.* `/shotgun`, signed out, registration data. Tap "Mon dossard", try to scroll, tap "Se connecter".

13. **Shotgun, already registered.** The shotgun card leaves the screen. The status and its button stay.
    *Video path.* `/shotgun`, signed in as a confirmed runner. Open, try to scroll.

14. **Joining a team.** Two tabs, "Équipe" and "Mes infos", work as in behaviour 10. "Équipe" holds the roster, the waiver and the button. Signed out, "Se connecter" replaces the panel, as in behaviour 11. A full team shows the roster and its message. The roster is the only thing that scrolls. The test id `team-full` stays.
    *Video path.* `/e/<code>` of a team with free seats, signed in without a registration. Open, tap "Mes infos", try to scroll.

### After the registration

15. **Account.** With a registration, two tabs, "Inscription" and "Compte". "Compte" holds the identity, the organiser space and the sign-out. The secondary links of "Inscription" sit side by side. The test id `paid-ticket` stays.
    *Video path.* `/compte`, signed in as a confirmed captain. Open, try to scroll, tap "Compte".

16. **Payment.** The heading takes one line. The transfer and its deadline share one line. The team link and "Retirer mon inscription" sit side by side. While the waiver is unsigned, two tabs, "Virement" and "Règlement", split the screen, and "Règlement" carries a mark until it is signed. On the waiting list, the ticket says only the rank.
    *Video path.* `/paiement`, signed in with an unsigned waiver. Open, try to scroll, tap "Règlement".

17. **Receipt.** The title takes one line and the rows tighten. The note that names the issuer stays.
    *Video path.* `/recu`, signed in as a confirmed runner. Open, try to scroll.

18. **Team.** The title is smaller. The roster is the only thing that scrolls. The invitation link stays visible under it.
    *Video path.* `/equipe`, signed in as the captain of a team with free seats. Open, try to scroll.

### Organisers

19. **Admin frame.** The "Espace orga" bar goes. On a phone, the seven tabs and "Verrouiller" form a grid of four columns and two rows, all visible, each at least 44 px high. On desktop they form one row. Tab names stay. Today's rule for the first tab stays.
    *Video path.* `/admin`, live data, signed in as organiser. Open, see every tab, tap "Inscrits".

20. **Pointage.** The place and "Grille / Clavier" share one row. In the grid, the tiles are one list, the only thing that scrolls. A name stays at least 3 px off the border of its tile. In the keypad, the keys take the height left and never go under 44 px. "Pointer" and "Annuler" stay visible. The prompt that ends the race fits above the tiles, and waits until no relay team runs any more. The loop just punched stays whole beside the name. The labels `PunchPanel.test.tsx` reads stay, and so does the place `combobox`.
    *Video path.* `/admin`, Pointage, live data. Open, scroll the tiles, tap "Clavier", type a bib.

21. **Coureurs.** A switch, "Coureurs · 26" and "Ajouter", separates the list from the form. Only the list scrolls.
    *Video path.* `/admin`, Coureurs, live data. Scroll the list, tap "Ajouter".

22. **DNF.** A switch, "À valider", "DNF" and "En course", each with its count, shows one of today's three lists at a time. Each list scrolls alone, with its actions unchanged.
    *Video path.* `/admin`, DNF, live data. Open, tap each segment, scroll the last list.

23. **Corrections.** The runners are one list, the only thing that scrolls, with a runner open or not. The labels `CorrectionPanel.test.tsx` reads stay.
    *Video path.* `/admin`, Corrections, live data. Open a runner, scroll.

24. **Inscrits.** A switch, "Inscrits" and "Mot de passe", separates the list from the form that sets a temporary password. The counts stay above the list. Only the list scrolls.
    *Video path.* `/admin`, Inscrits, registration data. Scroll the list, tap "Mot de passe".

25. **Inscriptions.** Four tabs, "Shotgun", "Paiement", "Postes" and "Orgas". The first holds the opening, the seats, the team size and the licence switch. The second holds the prices, the IBAN, Wero and the WhatsApp link. "Enregistrer" stays visible in all four and saves all four. A tab with an invalid field carries a mark. The station list and the organiser list each scroll alone. Nothing passes the right edge at 375 px. That is a defect today, in `StationListEditor.tsx` and `OrganiserListEditor.tsx`.
    *Video path.* `/admin`, Inscriptions, registration data. Open, tap "Postes", tap "Orgas", try to scroll sideways.

26. **Configuration.** A switch, "Édition en cours" and "Nouvelle édition", separates the two cards. The loop length and the GPX share a row, and the current track shows in the GPX label. The file field asks for a file in the language of the reader, and shows the whole name of the chosen file, wrapped. So does the photo field of "Coureurs". The save, start and delete buttons share a row. Their confirmations stay. A started edition says its state in the language of the reader, "en préparation", "en course" or "terminée".
    *Video path.* `/admin`, Configuration, registration data. Open, try to scroll, tap "Nouvelle édition".

### Texts

27. **Long texts.** Nine messages pass 80 characters without their variables, in French or in English. They become these.

    | Key | French | English |
    | --- | --- | --- |
    | `self-punch.already-punched` | Boucle {{loop}} déjà pointée. La suivante se pointe après le prochain top. | Loop {{loop}} already punched. Punch the next one after the next top. |
    | `self-punch.already-out` | Coureur éliminé. Vois avec l'organisation pour être réintégré. | Runner already out. Ask the organisers to be reinstated. |
    | `self-punch.rejected.not-your-bib` | Réservé à ce coureur, à son équipe de relais ou à l'organisation. | Only this runner, their relay team or an organiser can punch. |
    | `admin.finish.confirm` | Les {{runners}} dossards sont DNF. Terminer la course et figer le classement ? | All {{runners}} bibs are out. End the race and freeze the standings? |
    | `admin.setup.confirm-live` | Démarrer la course ? Le classement live devient public. | Start the race? The live standings become public. |
    | `admin.setup.confirm-setup` | Réouvrir l'édition ? Le GPX et les horaires redeviennent modifiables. | Reopen the edition? The GPX and the schedule can be changed again. |
    | `admin.did-not-finish.catch-up-confirm` | Rattraper {{name}} sur la boucle {{loop}} ? Retour en course avec un temps d'une heure. | Let {{name}} through on loop {{loop}}? Back in the race with a one-hour time. |
    | `registration.error.runner-has-raced` | Dossard déjà pointé ou passé à un poste. Corrige d'abord dans Corrections. | This bib has a punch or a passage. Fix it in the Corrections tab first. |
    | `registration.error.price-unset` | Prix non fixé. Renseigne-le dans Inscriptions avant de marquer payé. | Price not set. Set it in the Registration tab before marking paid. |

    The line that names the missing fields also gets long once assembled, four lines on a phone. It keeps one name per empty field, with short names such as "naissance" and "contact d'urgence", and takes two lines at most.
    *Video path.* `/admin`, Inscrits, registration data with the solo price emptied. Tap "Payé" on an unpaid runner, read the message.

28. **Texts that repeat what is beside them.** These seventeen go.

    | Text | Where | What already says it |
    | --- | --- | --- |
    | "Archives" above the title | `/archives` | The title |
    | "Compte" | Sign-in panel | The navigation |
    | "Ton compte coureur" | Sign-in panel | The form |
    | "Prends ton dossard" | `/shotgun` | The card titled Shotgun, which becomes the page heading |
    | The past opening time | `/shotgun`, once open | The active button |
    | The seat line | Shotgun card, once every seat is taken | The "Complet" ticket |
    | The reference above the title | `/paiement` | The row "Libellé du virement" |
    | The "Édition" row | `/recu` | The title |
    | "Règlement signé par tous" | `/equipe` | The count of signatures |
    | "Signatures manquantes" | `/equipe` | The count of signatures |
    | "Mon inscription" | `/compte` | The tab |
    | "Fiche coureur" | `/r/<runner>` | The name and the bib |
    | The place and time under the position | `/r/<runner>` | The timeline beside it |
    | "Espace orga" | Admin bar | The tabs |
    | "Coureurs inscrits" | Admin, Coureurs | The switch |
    | "Inscrits" above the counts | Admin, Inscrits | The switch |
    | "Nouveau mot de passe" above the form | `/compte?reset=<token>` | The label of the field. The title stays for screen readers |

    *Video path.* `/equipe`, signed in as the captain of the full team. Open, read the count. The other texts show in the videos of their own screens.

## Product choices

| What you will see | Rejected | Why |
| --- | --- | --- |
| "Confidentialité" sits in the header of every page. | Keep the footer, or move the link to the account page. | The footer costs 62 px on every screen. On 2026-12-15 the operator asked for the link on every page, for Google's review, so it stays on every page. |
| The waiver and the privacy policy open full screen, with a close button. | Pages of text to turn. | The operator settled on 2026-12-23 that a long text may scroll in its own viewer. The language button is not in the viewer, so a reader who lands there directly closes it to change language. |
| On a phone, the home page has "Shotgun" and "Tracé" tabs. | A smaller map under the seats. | The map would be too small to read. The seats and the button are what a runner comes for. |
| During the race, the runner in focus is a third tab of the course card. | A panel sliding over the map, or a fourth main tab. | A panel hides the map. A fourth main tab separates the runner from the marker just tapped. |
| The shotgun form is two tabs, and opens on what is missing. | Numbered steps. | Steps add a tap at the opening, when seats go in seconds. A runner who filled the form earlier ticks the waiver and taps, as before. |
| Signed out, "Se connecter" is a button that opens the panel. | The panel always open under the card. | The panel alone takes most of a phone screen. It costs one more tap. |
| The admin tabs are a grid of two rows on a phone. | A drop-down menu, or a strip that slides. | On race day a volunteer sees every tab and reaches it in one tap. |
| DNF shows one list at a time, with counts on the switch. | Three short lists on one screen, each scrolling. | Three scrolling areas on a phone are hard to use, and the rule allows one list. |
| On a phone, an archived race hides the bottom navigation. You tap "← Archives" first to reach "Compte". | Keep the navigation, with a map about 108 px high. | The replay is watched on the map, and Pointage already hides the navigation. |
| The registration settings are four tabs with one save button. | One save button per tab. | An organiser cannot leave a tab and lose what was typed in it. |

## Out of scope

These screens fit at both sizes today. They change only through the frame of behaviour 1.

- `/compte` signed in without a registration, as an organiser, and with a password account.
- `/paiement` once confirmed.
- `/paiement`, `/confirmation` and `/recu` without a registration.
- `/confirmation` for a solo runner and for a captain.
- `/equipe` without a team.
- `/e/<code>` with an unknown code.
- `/r/<runner>` with an unknown runner, and for a runner of an archived edition.
- `/archives/<edition>` when the edition is not archived.
- `/admin` signed out, and signed in without the organiser role.
- The home page and `/shotgun` with no edition announced.
- The sheet that follows runners. Its list scrolls alone.
- The sheet that punches a loop, for a solo and for a relay.

The test sign-in form exists only locally and on previews. It makes `/compte` 941 px high there. It never ships to production, so the videos hide it.
