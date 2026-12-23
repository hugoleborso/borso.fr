# Every Talos screen fits, with no unnecessary text

## Goal

The owner opens any screen of Talos and sees it whole, on his phone and on a desktop. Only one list of the same elements may scroll, and no sentence explains the interface. The rules are the *Product invariants* of `docs/standards/05-frontend-architecture.md`.

This spec is the smallest change that makes each existing screen conform. It changes no action and no stored data, apart from one claim row per todo list, which makes two same todos sent at once store one. The API changes in one way: beside each text it sends, it sends the title of every page the text names (behaviour 20).

## Measured today

Measured on 2026-12-23 on the local dev server filled with long names and full lists, with `SCROLL_SCAN` of `scripts/hooks/checks/screen-fits.core.ts` and the raw page height. Heights are pixels of content over pixels of view. "Fits" means no overflow.

| Screen | 375 x 667 | 1280 x 720 | What overflows |
|---|---|---|---|
| « Jour », « Aujourd'hui » | 928 / 667 | 814 / 720 | The page: learnings, meeting, todos and eight focus chips in one column |
| « Jour », « Semaine » | 1648 / 667 | 1264 / 720 | The page: the same blocks around seven days |
| « Todo », « Par moment » | 2398 / 455 | 2376 / 508 | The todo area: one list per moment |
| « Todo », « Par sujet » | 3133 / 455 | 2957 / 508 | The todo area: one list per topic |
| « Talos propose », « Historique » open | 3335 / 455 | 2775 / 508 | The card area: pending cards, then expired and decided rows |
| Learning sheet | 624 / 447 | 574 / 492 | The sheet body, around a diff that scrolls inside it (1783 / 200) |
| Learning sheet, comment open | 624 / 355 | 574 / 400 | The same |
| One proposal, four choices | 1298 / 667 | 962 / 720 | The page: reason, draft and choices |
| One proposal, comment open | 1390 / 667 | 1054 / 720 | The same |
| One todo with a source and a commitment | 2348 / 667 | 1904 / 720 | The page: todo, whole source, commitment and its sources |
| One todo, being edited | 410 / 375 wide | Fits | The page, sideways: date, « Annuler » and « Enregistrer » on one line |
| One commitment | 889 / 667 | 753 / 720 | The page: text, sources, delete |
| One commitment, delete asked | 915 / 667 | 779 / 720 | The same |
| « Brouillons », « Historique » open | 2773 / 667 | 2089 / 720 | The page: two lists |
| One draft | 1018 / 667 | 806 / 720 | The page: subject, message, four buttons |
| « Second brain », « En retard » open | 1269 / 667 | 1269 / 720 | The page: late pages, search, tiles |
| « Second brain », searching | 927 / 667 | 927 / 720 | The page: tiles, then the results below them |
| « Graphe », « Semaine » | 5485 / 447 | 5245 / 500 | The view: new pages, then new links |
| One memory page, project | 1073 / 667 | 761 / 720 | The page: text, incoming links, outgoing links |
| One memory page, meeting | 1293 / 667 | 949 / 720 | The same |
| One memory page, domain | 1276 / 667 | 1063 / 720 | The same |
| « Réglages » | 968 / 667 | 968 / 720 | The page: four cards |
| Any full-height screen, offline | 717 / 667 | 770 / 720 | The page, by the height of « Hors ligne » |
| One past brief, long | 1372 / 667 | 956 / 720 | The document itself |
| One weekly review, long | 1404 / 667 | 1092 / 720 | The document itself |

The scan answered nothing for « Jour » at 1280, « En retard » open, the search, two of the memory pages, the commitment at 1280 and the sideways overflow. It discounts one list, so unlike sections around that list go unseen. The raw height shows them.

Two defects were found on the way.

- The two-line previews are not cut. `block` and `line-clamp-2` sit on the same element, and `block` wins. A draft preview measures 162 px where two lines take 36. The same pair of classes is in `DraftRow`, `ProposalSwipeCard`, `FocusCandidateCard` and `HistoryRow`.
- On a proposal, the back arrow is drawn in the middle of the screen instead of on the left.

## Behaviours

The view left between the top of the screen and the tab bar is 587 px at 375 x 667 and 640 px at 1280 x 720. The heights below are inferred from the blocks measured today. The implementation measures them again.

In each *Video path*, `<day>` is the Paris day of the filming and the site is `http://localhost:5180`. The data is the fill script `fill.mjs` of the audit. Each path is filmed before and after with the same gestures.

1. **« Jour » shows one thing per tab.** The tabs come right under the date and are « Aujourd'hui », « Semaine » and « Focus ». « Aujourd'hui » holds the learnings link, the next meeting and the todos of the day. « Semaine » holds the score and the seven days. « Focus » holds the focus chips and the link « Focus de la semaine » that opens the choice. The page never scrolls. In each tab, only its list does (todos, days or chips). « Aujourd'hui » leaves about 230 px to the todos on the phone. `App.test.tsx` and `App.focus.test.tsx` read « Focus de la semaine », which stays.
   *Video path*: `/`, try to scroll, tap « Semaine », scroll the days, tap « Focus » (before: scroll down to the chips).

2. **The todos are one list with dividers.** In « Par moment » and « Par sujet », the groups become the rows of a single list. The titles « Aujourd'hui », « Cette semaine » or the topic names are its dividers. The title, the tabs and the « Nouvelle tâche » bar stay still. The title of a group sticks to the top of the list while its todos scroll under it, until the title of the next group pushes it out. It is opaque, so nothing shows through it. The neighbours of « Graphe », grouped by role, are drawn by the same component and stick the same way. `data-todo-list` stays, because `App.todo.test.tsx` reads it.
   *Video path*: `/todos`, scroll the list slowly until « Cette semaine » pushes « Aujourd'hui » out, tap « Par sujet », scroll.

3. **« Talos propose » opens its history apart.** The two folded blocks « Expirée (n) » and « Historique (n) » leave the bottom of the list. One history button with the total count, named « Historique (n) » for a screen reader, sits at the right of the title and opens a sheet. The sheet holds one list, newest first, and each row keeps its status chip (« Expirée », « Acceptée », « Refusée ») and « Revenir sur ma décision ». On the « Apprentissages » tab, the same button opens the decided learnings and keeps the name « n tranchés ». The button is not drawn on the « Brouillons » tab or when there is nothing to show. The gesture hint stays under the list and does not scroll. `ProposalBoard.test.tsx` reads « Expirée ( » and `LearningList.test.tsx` reads « tranché ».
   *Video path*: `/proposals`, open the history (before: scroll to the end, then « Historique »), scroll it, close it.

4. **A learning reads in two tabs.** The sheet keeps the title and the decision buttons in place. Between them, the tab « Correctif » shows what happened and what each decision does, and the tab « Diff » shows the branch and the diff. Only the lines of the diff scroll, down and sideways. The comment field, once open, takes the place of the tab content. The two sentences become « Accepter fusionne la branche dans main. » (39 characters, from 103) and « Refuser supprime la branche. » (28, from 64). `LearningList.test.tsx` reads both sentences and the `data-learning-*` attributes.
   *Video path*: `/learnings`, tap « Vérifier le créneau et le lieu… », try to scroll, tap « Diff », scroll the diff.

5. **A proposal reads in tabs, with its decision always in view.** Chips and title stay at the top, and the comment button with « Refuser » stays at the bottom. The tabs are « Pourquoi », « Brouillon » and, when the proposal offers choices, « Choix ». « Choix » lists one button per choice. Without choices, « Accepter » sits beside « Refuser ». The comment field, once open, takes the place of the tab content, and the comment still travels with the decision. The back arrow is on the left. On the phone this leaves about 219 px to a tab, and the longest reason measured takes 168.
   *Video path*: `/proposals/<day>-aa-complete`, try to scroll, tap « Brouillon », tap « Choix » (before: scroll down to the choices).

6. **A todo shows its context one tab at a time.** The todo card stays at the top. Below it, « Engagement » shows the commitment text and « Sources » lists the source of the todo and those of the commitment, each once. With only one of the two, no tab is drawn. A source that is a page of the memory opens on its own screen instead of unfolding inside this one.
   *Video path*: `/todos/aud0000001`, try to scroll, tap « Sources », tap the page source (before: scroll through it).

7. **Editing a todo stays inside the phone.** The date takes the full width, and « Annuler » and « Enregistrer » sit on the line below it.
   *Video path*: `/todos/b2c3d4e5f6`, tap « Modifier », try to scroll sideways.

8. **A commitment reads in two tabs.** « Engagement » shows its text and « Sources » its list, as in behaviour 6. « Supprimer » stays at the bottom, and the question « Supprimer cet engagement ? » takes its place without moving the page.
   *Video path*: `/commitments/engagements/audit-00`, try to scroll, tap « Sources », tap « Supprimer », tap « Annuler ».

9. **« Brouillons » opens its history apart.** The history button of behaviour 3 sits at the right of the title and opens the sent and abandoned drafts in a sheet. The page then holds the ready drafts alone. `DraftView.test.tsx` reads « Historique ( ».
   *Video path*: `/drafts`, open the history (before: scroll to the end first), scroll it.

10. **A draft keeps its buttons in view.** The recipients, the subject and the four buttons stay still, and the subject takes the heading size instead of the page title size. The message sits between them in its own frame.
    *Video path*: `/drafts/<day>-audit-0`, try to scroll, and « Copier » is visible throughout.

11. **« Second brain » opens the late pages apart.** « En retard · n » keeps its place and opens a sheet with the list. `App.memory.test.tsx` reads « En retard · ».
    *Video path*: `/brain`, tap « En retard · 12 », scroll the list.

12. **A memory search shows its results at once.** While a search is typed, the results take the place of « En retard », « Graphe », « Index » and the tiles, right under the field. Clearing the field brings them back.
    *Video path*: `/brain`, type `atlas`, scroll the results.

13. **The week of the graph is two lists in two tabs.** « Nouvelles pages · n » and « Nouveaux liens · n » become a pair of tabs, and one list shows at a time.
    *Video path*: `/brain/graph?view=week`, scroll, tap « Nouveaux liens ».

14. **A memory page reads in tabs.** « Page » shows the chips and the text, « Liens entrants » and « Liens sortants » each show their list, with their counts. A tab with no link is not drawn, and a page with no link has no tabs. The title of the page takes the place of the file path beside the back arrow, and it is no longer repeated in the text.
    *Video path*: `/brain/page/second-brain/projets/revue-atlas`, try to scroll, tap « Liens entrants ».

15. **« Réglages » fits as four short blocks.** « Scan » is one line, with its state and its button at the right. « Passkeys » is one line with the count, and opens a sheet with the list and « Ajouter ». « Notifications » shows its title and its buttons, and « Se déconnecter » is a button without a card. The back link is the arrow the other screens use, and grows from 36 px to 44.
    *Video path*: `/settings`, try to scroll, tap « Passkeys » (before: scroll down to « Se déconnecter »).

16. **« Hors ligne » does not push the screen.** When the banner shows, the screen under it is shorter by the banner's height, and the page does not scroll.
    *Video path*: `/todos`, cut the network with `agent-browser set offline on`, try to scroll the page.

17. **A preview takes two lines.** The previews of drafts, proposals, focus candidates and history rows are cut at two lines, as intended. The whole text stays one tap away on the draft and the proposal.
    *Video path*: `/drafts`, scroll the list.

18. **The unnecessary texts are gone.** Beside those of behaviours 4, 14 and 15:
    - « Ton chief of staff personnel. » on the sign-in screen is deleted.
    - « 8 sujets : au-delà de 3, ta semaine se disperse. » on the focus choice is deleted. The count « 8/3 choisis » already turns red. `App.focus.test.tsx` reads the sentence.
    - « Rien à décider. Talos repassera ce soir. » becomes « Rien à décider ». `ProposalBoard.test.tsx` reads it.
    - « Ailleurs dans Talos » above the tiles is no longer drawn. It stays the name of the group for a screen reader. `App.memory.test.tsx` reads it.
    - « Activées » and « Désactivées » in the notification settings are deleted. The buttons « Activer » or « Tester » and « Désactiver » say it.
    *Video path*: `/login` signed out, then `/focus` and `/brain` signed in.

Only one text drawn on a screen is longer than 80 characters today, the first sentence of behaviour 4. `scan.prompt` is longer too, and is exempt in `LONG_BY_DESIGN`.

## Product choices

- **« Focus » is a third tab of « Jour ».** You no longer see your focus under your todos without a tap. Rejected: a row of chips sliding sideways under the todos. It would keep the focus in view and leave room for one or two todos.
- **The next meeting shows on « Aujourd'hui » only.** « Semaine » then shows about three days at once instead of one. Rejected: keeping the meeting above the tabs.
- **Grouped todos count as one list.** You scroll all your todos in one go, as today, with « Cette semaine » or « Serre » as dividers. Rejected: one tab per moment. You would no longer see an overdue todo and tomorrow's on the same screen. The neighbours of « Graphe », grouped by role, follow the same choice.
- **Expired and decided proposals share one history.** You open one list, where a chip tells an expired proposal from a refused one. Rejected: two buttons, which do not fit beside the title at 375 px.
- **The history is a sheet, not a fourth tab.** Three tabs with counts already fill the width of the phone.
- **A source opens on its own screen.** The back arrow brings you back to the todo. Rejected: unfolding it in place, which puts a whole page inside another.
- **The sources of a todo and of its commitment share one tab.** You no longer see which of the two a source came from. Rejected: two tabs named « Source » and « Sources ».
- **The passkeys move behind one line.** You add or remove one after one more tap. Rejected: tabs in « Réglages » for four short blocks.
- **The file path leaves the page header.** You read « Revue Atlas » instead of `second-brain/projets/revue-atlas`. A long press on the title still shows the path in the action sheet.

## Out of scope

These screens conform and do not change, apart from the texts of behaviour 18.

- « Garde trois sujets », « Engagements », « Relations », « Tâches récurrentes », « Lancements » and « Historique ». Each scrolls one list.
- « Talos propose » on its three tabs with nothing unfolded, except the place of the history button.
- « Graphe » on its map, its list and « Sujets ».
- A decided proposal, a todo without source or commitment, a short memory page, a short past brief, and a missing item.
- The sheets of a day, of a focus topic and of the last scan, and the action sheet of a long press.
- The sign-in screen, both with a passkey and with a start code.

« Parler à Talos » (`/talk`) leaves for Claude Code as soon as it opens, so it was not measured. From its code it holds a title and one button. The « Notifications » block with notifications on was not reached, because the test browser holds no subscription. Its code draws one more button than the block measured.

## Answered by the operator

On 2026-12-23: a long text may scroll when he opens it on purpose, in a viewer dedicated to that text.

19. **A long text opens in one text viewer.** A past brief and a weekly review open straight into it, because the text is the whole screen. Everywhere else (a memory page, the message of a draft, the text of a commitment, the reason and the draft of a proposal), the screen shows the lines that fit, without scrolling. When the text is longer, it stops at the end of a whole line, a row with a chevron under it says it goes on, and a tap opens the viewer. The viewer holds one row with the whole title of the text and the close button, then the text, and only the text scrolls.
    - The cut never ends on an empty line. A quote or a code block that fits is shown with its whole box. A cut card shows at least one line, from 550 px high, so a long title above it takes fewer lines on a small screen. When that is not enough, a draft shows fewer recipients and « +n » opens them all. A long todo without a commitment takes the free room of the screen.
    - A cut text never scrolls, with the keyboard either. A link the cut hides takes no focus, and the chevron opens the whole text.
    - A title the page cuts at two lines has the same chevron and opens whole in the viewer.
    - In a card, code wraps its lines and a table too wide breaks its words, so nothing moves sideways.
    - The title is said once. When the text is nothing but its title, such as a long todo, the row holds the close button alone.
    - The viewer opens on the first line, with no ring around the close button. The text is 17 px high on lines of 28 px, a long todo included. The draft of a learning is a diff and keeps its code look. The title row holds the whole title, up to 300 characters. Code keeps its lines whole and a table its words. Both move sideways when they are wider than the screen. On a desktop it stands in a card, with lines of 600 px at most.
    - A past brief and a weekly review keep their own title and back button, and take the same text style.
    - The viewer carries `data-text-viewer`. It replaces every scrolling text frame behaviours 5, 6, 8, 10 and 14 would otherwise need.
    *Video path*: `/brain/page/second-brain/projets/revue-atlas`, tap the text, scroll it, close. Then `/drafts/<day>-audit-0`, tap the message.

20. **A page is named by its title.** Every text of the memory that links a page shows the title of that page in place of its path, on every screen: titles, subjects, reasons, todos, drafts, meetings, focus, topics and reviews. All of them pass through the same function.
    - The API sends the titles as `pageTitles`, read in one query per answer, and in a second one when a title itself names a page. A title is decoration: when that read fails, the answer still comes, the names are rebuilt from the paths, and the wide event carries `memory.is_titles_read_failed`.
    - The message of a draft and the « Brouillon » tab of a proposal show the names too, and « Copier » copies what is shown.
    - A field the owner edits keeps the stored text, so saving never rewrites a link. A choice of a proposal and a focus are also sent back as stored.
    *Video path*: `/commitments`, `/proposals`, `/drafts` and `/todos` with a commitment, a proposal, a draft and a todo that link a page.

21. **Five smaller changes came with the names.**
    - The header of a commitment shows its title in place of its path.
    - From the fourth recipient on, a draft shows two names and a « +n » chip, which opens a sheet with all of them.
    - The labels of the graph map wrap on several lines.
    - A long name wraps inside its recipient chip, and a web address breaks at the end of the line, so no screen moves sideways.
    - A todo linked to a commitment keeps the title of that commitment, even when both are worded the same, because it is the only sign of the link.
    - The summary day of a memory page is said once.
    - The excerpt of a search result leaves out the title written above it.
