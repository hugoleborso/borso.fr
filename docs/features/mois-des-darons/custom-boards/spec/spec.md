# A member builds a board of charts and has it published

> The operator asked for this spec, answered three questions, read a summary of the product choices proposed in his place, and answered « Construis les tableaux » on 2026-12-24. **Approved** marks a choice that summary, or the mockup's own message, named. **Delegated** marks a choice made in his place, which he was not shown. The plan challenged each one on merit the same day, corrected some and added others.

## Perspectives confronted

- [x] **Client / business**: success is that boards exist and are fun to look at. He approved the freeze on 1 February and the rule on deletion (2026-12-24).
- [x] **Product**: every member composes, an admin agrees before publication, a published board is frozen, and its author changes only their own version (2026-12-24).
- [x] **Tech-lead**: no dependency, no secret, no external service, so nothing needed his decision. The rows are delegated, by his go-ahead of 2026-12-24.
- [x] **Developer**: delegated, by his go-ahead of 2026-12-24.
- [x] **Designer**: he had the playable mockup, asked for the spec from it, then for the build, with no remark on its look (2026-12-24).

## Why

The application shows four views of the month, chosen by its author. The friends have their own questions, such as whether Pantoufle really goes to bed. A board lets one of them ask it with charts and put it in front of the group.

- **Output metric:** by the end of January, members have made boards and enjoy looking at them. His words: « Si on en a créé et que du coup c'est amusant de les regarder ».
- **Input metrics:** a member composes a board and proposes it; an admin publishes it; another member opens it and moves its slider.
- **Field observation:** the operator's request of 2026-12-24. No friend has been asked, and the competition has not started.

## Result

Mockups: https://claude.ai/artifact/1WS6LwpNkboMd8eJ3kKbg5, playable at phone and desktop widths, on the application's seeded month.

`Classement` gains a fifth tab, `Tableaux`. Before 1 January, when that screen is the countdown and has no tab, a row of the countdown opens the same list. Audience: signed-in members only, like the rest of the application.

| Screen | What it holds |
| --- | --- |
| **Tableaux** | The list of boards: title, author, a drawing of the layout, a state. `Créer` starts one. |
| **A board** | Up to 8 cells that fit the screen, 2 by 4 on a phone and 4 by 2 on a desktop or a phone held sideways. A component takes 1, 2 or 4 cells. A tap enlarges one, with its values as a table beside or under it. |
| **Its versions** | `Publié`, `En attente` and `Ma version`, a switch shown when the reader has two of them or more. |
| **Composing** | `Ma version`: the same grid, with a `+` in each free cell, arrows to reorder, and `Proposer`. |
| **A component** | A live preview above four tabs: `Type`, `Données`, `Filtres`, `Curseur`. |

Where the mockup and this spec differ, the spec wins:

- There, changing a published board hides it from the others. Here the published version stays.
- `Copier` and `Mettre à l'affiche` are there. Nobody asked for them, so they are out.
- Its links to reset the data and to change role are tools of the mockup.
- There, only a component can be deleted. Here a board can be too.

## Use cases / edge cases

```mermaid
stateDiagram-v2
  [*] --> waiting: the author proposes, a frozen copy of the draft is sent
  waiting --> published: an admin accepts
  waiting --> refused: an admin refuses
  waiting --> replaced: the author proposes again
  published --> replaced: a later copy is accepted
```

The diagram follows a copy. The draft belongs to its author and stays editable whatever happens to its copies.

### Happy path

1. A member opens `Tableaux` and touches `Créer`. They name the board.
2. They touch a free cell and pick a type: text, number, light, shares, bars, line, bubbles, heat map or 3D bars.
3. They pick the data. A chart takes a dimension in X, then by type a measure or a second dimension in Y, a colour and a size.
4. They keep some values with filters, such as one member and one task.
5. They add a slider on any dimension. On a day or an hour it shows either everything up to that point or that point alone. A button plays it.
6. They fill other cells the same way. The draft saves itself, and only they see it.
7. They touch `Proposer`. The board shows `En attente` to them and to the admins, and to nobody else.
8. An admin opens it, and accepts or refuses. Accepted, every member sees it in `Tableaux`.
9. The author changes their version later. Everyone still sees the published one until an admin accepts the new one.

### Data a component can use

- **Rows:** the valid successes of adopted tasks, the ones the ranking counts.
- **Dimensions:** day, day of the week, hour, member, task, limit, with or without a photo, member who proposed the task. Days and hours are Paris ones.
- **Measures:** points, successes, percentage of the goal, points per success, distinct members, distinct tasks, active days.
- **Percentage of the goal:** points of the members who picked a goal, divided by the sum of those goals, over the members the filters keep, whether they scored or not. A member without a goal is left out of a chart of it, and a number or a light over nobody with a goal says `Sans objectif`.
- **A light** compares one measure with a number (`≥`, `≤`, `=`) and shows one of two texts. It compares the rounded value the screen shows.
- **Numbers are live.** Publishing freezes the layout, the texts and the settings, never the data.

### Edge cases

- The board is full at 8 cells: no `+` is left, and a size that no longer fits cannot be picked.
- A 4-cell component comes first on a desktop, so any set of 8 cells fits both grids.
- Shares, text, number and light fit one cell. Every other chart takes two or four.
- A colour or a share on more than 8 tasks or members shows the 7 largest and groups the others as `Autres`. A colour never moves to somebody else while the slider moves.
- A colour takes any dimension but the day and the hour. Bars take one only for points and successes, the measures that add up.
- A name too long for its place goes above its bar, and a day of the week shortens. One that is still cut reads whole once the component is enlarged.
- Filters that leave no success show `Aucune réussite` in a chart, and a number shows 0.
- The scale of a chart stays still while its slider moves.
- Before 1 January a board can be composed and proposed. Its charts are empty. Every member can be picked in a filter, even one with neither a goal nor a success.
- An admin's own board waits like any other, and they may accept it themselves.
- The author proposes again while a copy waits: the new copy replaces it.
- A refused copy never touches the published one.
- An author with a published board and a newer draft can look at both.
- A board open on two devices of its author keeps the last save.

### Error cases

- Proposing a board with no component or no name: the button stays disabled, and the API refuses.
- An admin decides on a copy the author has just replaced, or that another admin has just decided: refused, and the screen loads the current one.
- A member who is not an admin accepts or refuses: 403. A member, admin or not, writes on the board of somebody else: 404. The list never holds a draft or a waiting board the reader may not see, and the address of one opens the list.
- A setting outside the closed lists, more than 8 cells, or a text too long: refused.
- From 1 February every write is refused, "le mois est terminé".
- Saving fails: the board says so and keeps what was typed.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Who can compose | Admins / everyone | Every member (operator, 2026-12-24) |
| Who publishes | The author / an admin | An admin agrees first (operator, 2026-12-24) |
| Changing a published board | Live / through an admin | The author changes their own version. The published one never moves without an admin (operator, 2026-12-24) |
| Changing somebody else's board | Allow / forbid | Forbidden (operator, 2026-12-24) |
| What a board holds | Charts only / more | Charts in one, two and three dimensions, text, lights and numbers (operator, 2026-12-24). The nine types are those of the mockup |
| How many admins agree | One / a vote | One, as for refusing a success (approved, 2026-12-24) |
| An admin's own board | Accept it alone / another admin | They may accept it, as their vote counts on their own task (approved, 2026-12-24) |
| Reason with a refusal | None / mandatory | None. The author sees `Refusé` (approved, 2026-12-24) |
| Telling the admins | Push / the list | The list, where waiting boards come first (approved, 2026-12-24) |
| After 31 January | Freeze / keep composing | Freeze, as every other screen (approved, 2026-12-24) |
| Deleting a board | Never / its author | Its author, while no version is published, with a confirmation (approved, 2026-12-24) |
| Fitting a board on a screen | Scroll / 8 cells | 8 cells, because `docs/standards/05-frontend-architecture.md` refuses a page that scrolls (approved, 2026-12-24) |
| Where the numbers are computed | API / browser | Browser. The slider then answers at once, without a request per step. `GET /api/successes` and `/api/tasks` already give every member these data (delegated, 2026-12-24) |
| Who can be picked as a member | Those of the standings / every account | Every account. `GET /api/boards` also gives each member's identifier, pseudo and goal, because the standings leave out who has neither a goal nor a success, and nobody could compose about them (delegated, corrected 2026-12-24) |
| Drawing the charts | A library / SVG by hand | SVG by hand, as `RaceChart.tsx` does. The same drawing must fit a cell of 116 px and a whole screen, keep its scale while a slider moves, and turn in 3D, and one look must hold across the charts. The geometry is pure and tested (delegated, 2026-12-24) |
| Storing a board | One table per component / one text | One JSON text checked by zod at write and at read. A board is always read, saved and frozen whole, so one value cannot be half saved. DSQL has no `jsonb` (delegated, 2026-12-24) |
| What `Proposer` freezes | The stored draft / what the author has on screen | What is on screen. The request carries the board, saved and frozen in one transaction, so a late save never gets an older board published (delegated, corrected 2026-12-24) |
| Reaching the boards before January | Wait for the tabs / a row of the countdown | A row. The month opens in a week, and members compose before it (delegated, 2026-12-24) |
| Naming a board | At `Créer` / later | At `Créer`, in a sheet with one field, so a tap leaves no empty board behind. The name changes later in `Ma version` (delegated, 2026-12-24) |
| Which version a row of the list shows | The newest / the one its state names | The one its state names: the waiting copy, the version of its author once refused or never proposed, else the published one. The name and the drawing then never contradict the word beside them (delegated, 2026-12-24) |
| State of a published board in the list | No word / `Publié` | `Publié`, as on the switch inside. A row without a word leaves the reader to guess whether everyone sees it (delegated, 2026-12-24) |
| Place of the state in a row | Centred in its column / at the right edge | At the right edge, all on one line down the list, so the eye compares them without searching (delegated, 2026-12-24) |
| Order of the list after the waiting boards | By date / by state | Refusals, then published boards, then drafts, newest first in each. A refusal is an answer its author has not read, and drafts would push down what the group comes to look at (delegated, 2026-12-24) |
| Room of a phone held sideways | Keep the bar of the application / hide it on an open board | Hide it, with the install band, on an open board of a phone held sideways. The back button leads out. The settings and the values of an enlarged component stand beside the drawing, and every screen stays clear of the notch (delegated, 2026-12-24) |
| Lowest window a board is drawn for, phone held sideways | None stated / 568 by 320, and 720 by 320 with a notch / lower | 568 by 320, and 720 by 320 with a notch, with or without the message of a failed save. On a phone held sideways that message takes the place of the choice of version. The narrowest phones with a notch are a guess, no list of them was looked up (delegated, 2026-12-24) |
| Ground of a board | The near white of the other screens / a cream | A cream. « blanc crème comme le reste, du blanc daron et pas blanc blanc » (operator, 2026-12-24). It covers the list, the components, the enlarged one and its settings. The shade, `#fdf5e0`, sits between the paper and the butter (delegated, 2026-12-24) |
| Grid of a phone held sideways | 2 by 4, as upright / 4 by 2 | 4 by 2, as on a desktop. Upright rows left 15 px to a drawing there, and lines were one stroke. The arrows and the drawing in the list follow the same grid. The installed application stays upright, so this serves a page opened in the browser (delegated, 2026-12-24) |
| Drawing of a board in the list | One shape / the shape of the screen | The shape of the screen, 2 by 4 on a phone and 4 by 2 on a desktop, with its free cells. The reader recognises the board that opens, and the phone keeps the width for the name (delegated, 2026-12-24) |
| Switching between versions | An edit button / a switch | A switch, `Publié`, `En attente`, `Ma version`. One control shows which versions exist and which one is on screen (delegated, 2026-12-24) |
| Chart and values, enlarged | One or the other / both | Both, so the reader checks a mark against its number without losing the chart. The table is the one list that scrolls (delegated, 2026-12-24) |
| Telling eight lines apart | Colour alone / a touch | Enlarged, touching a name or a line fades the others, because the eight colours do not all stay apart for a colour-blind reader (delegated, 2026-12-24) |
| Percentage without a goal | 0 % / said as such | `Sans objectif`, and out of the charts. 0 % would mock a member who scored but never picked a goal (delegated, 2026-12-24) |
| What a light compares | The exact value / the one shown | The rounded value shown, so a light never contradicts the number beside it (delegated, 2026-12-24) |
| Rounding the percentage of the goal | Nearest / down | Down. 99.6 % then reads 99 %, so no number and no light says a goal is reached before it is (delegated, 2026-12-24) |
| Look of a light | A tick and a cross / a bulb lit or not | A bulb, lit in brick or struck out in grey. The author picks the condition, so a lit light can be bad news, and a tick would call it good (delegated, 2026-12-24) |
| Title of a component its author left empty | The measure and its groupings / with the filters too | With the filters: `Réussites par heure, Pantoufle et 2 autres`. A number over one member would otherwise read as the number of the group (delegated, 2026-12-24) |
| Version a board opens on | Always the published one / the one its row showed | The one its row showed, so the name touched in the list is the name that opens (delegated, 2026-12-24) |
| Size of a text or a number | Fixed / the largest that fits its cell | The largest that fits, never under 12 px, so a board reads from afar on a computer and nothing is cut in a cell of a phone. A plain text stops at 28 px, because it is read and not looked at (delegated, 2026-12-24) |
| More than 8 tasks or members in colours | A ninth colour / `Autres` | The 7 largest and `Autres`, chosen over the whole slider, so no colour changes owner on the way (delegated, 2026-12-24) |
| Order of bars that carry a name | As stored / largest first | Largest first, over the whole slider. The eye finds who leads at once, and a bar never changes place while the slider moves, so it can be followed. Days, days of the week and hours keep their own order (delegated, 2026-12-24) |
| Rows a low cell shows | The largest of the slider / those that hold something | The largest of the slider, and one that is empty at the position gives its place to one that is not. The others stay where they are. A cell of two rows otherwise showed two zeros while the values were in `et 6 autres` (delegated, 2026-12-24) |
| A name too long for its bar or column | Slanted / shorter or above the bar | Beside the bars when every name shown fits, else each on its own line above its bar. In a low cell it stays beside and is cut, because a line of its own takes the place of a second bar. A column writes `Lun.`, then `L`. Slanted text takes the height a phone lacks and is hard to read (delegated, 2026-12-24) |
| Reading a value on bars | An axis / the value on each bar | The value on each bar, and the axis only when the values do not fit. The reader gets the number without measuring against a line (delegated, 2026-12-24) |
| What a legend says | Names alone / with a value | The percentage beside each share, the total in the middle, and the value reached beside each cumulated line. Other lines and bars give names alone, because the last hour of a line sums up nothing. In a cell of a phone the values go before the names do (delegated, 2026-12-24) |
| Order of a legend and of the table of values | Over the whole slider / at its position | Largest first at the position shown, `Autres` last. The names a small cell holds are then the largest the reader sees, and the table never puts 8 above 27. Colours never move, and neither do the bars and rows drawn in the chart. Time keeps its order in the table. `et 4 autres` counts every task or member left out, those inside `Autres` included (delegated, 2026-12-24) |
| Parts worth nothing | Listed / left out | Left out of the legend and of the table of shares and stacked bars, at each position of the slider, where they have no mark to find. A row just touched stays. A line stays, because a flat line says somebody did nothing (delegated, corrected 2026-12-24) |
| Room of a legend while a slider moves | That of the position / that of the whole slider | That of the whole slider, for its widest name, value and count. The drawing keeps one place and one size during a play, so what moves is only what changed (delegated, 2026-12-24) |
| Values of an enlarged chart in colours or on two dimensions | One row for each mark / one row for each colour or name, that opens | One row for each colour or name with its total, and a touch opens its own values. Eight members over 24 days make 192 rows, and nobody finds a number there. The rows carry the colours, so they replace the legend: names are whole and each one is a target of 44 px (delegated, 2026-12-24) |
| What a touch reaches besides lines | Lines only / every chart in colours | Every chart in colours. The same eight colours make a ring and stacked bars, so the same reader mixes them up there. Touching « Autres » in a ring lists what it holds (delegated, 2026-12-24) |
| Values of an enlarged number or light | None / one for each position of its slider | One for each position. The reader then sees how the number got there. Without a slider there is no table, because it would repeat the number (delegated, 2026-12-24) |
| Order of the table of an enlarged number or light | Largest first / the order of its slider | The order of its slider, tasks and members included. Each row is a position, so the reader follows the slider down the table. Largest first would make the slider jump from row to row (delegated, 2026-12-24) |
| Slider in a component of one cell on a phone | The slider / the button and the position | The button that plays and the position. The room left for the slider is about 50 px for 31 days, which no finger can aim at. The slider itself shows once the component is enlarged (delegated, 2026-12-24) |
| Slider in a cell too low for it and its drawing | Both, the drawing in what is left / the drawing alone | The drawing alone, in a cell under 88 px on a phone and 128 px on a computer. The band of the slider leaves the cell, whatever the type and the number of cells, and the slider and its button are there once the component is enlarged. Measured at 375 by 560 with insets, the drawing goes from 11 px to 43. Under 88 px the band leaves the drawing less than 31 px. At 25 px bubbles name one axis of two, and at 11 px lines are one stroke. The choice looks at the size of the cell and never at the position, so nothing jumps during a play (delegated, 2026-12-24) |
| Position of a slider whose band has left the cell | Once enlarged only / beside the title | Beside the title, in the room of the longest position, up to two fifths of the line and then cut. In one cell it goes under the title when both do not fit on one line. A number over one task would otherwise read as the number of the month (delegated, 2026-12-24) |
| A play still running when the component is reduced to a cell without the band | Stop / go on to its end | It goes on, as in every other cell, and the position beside the title says so. Enlarging again gives the button back (delegated, 2026-12-24) |
| Pace of a play | One pace / by dimension | Eight seconds for the days or the hours, with at least a quarter of a second and at most one second each. One second for each member or task, because their name must be read (delegated, 2026-12-24) |
| Enlarging while a slider plays or has moved | Start over / go on | It goes on, at the same position, and it stays there once the component is reduced. The reader enlarges because of what they just saw (delegated, 2026-12-24) |
| Position of a slider, enlarged or in the preview of the settings | Two lines / whole | Whole. The author picks the slider there, so they must read what it stands on. The bar keeps the height of the longest name, so the chart never moves during a play (delegated, 2026-12-24) |
| An enlarged light | Bulb at the left / centred and large | Centred and large, the bulb over its text, as an enlarged number is. It is enlarged to be read from afar (delegated, 2026-12-24) |
| Slider with one position | Shown / hidden | Hidden, as with none, because it has nowhere to go (delegated, 2026-12-24) |
| Component with a slider, before anybody moves it | First position / last position | The last one, for a number and a light too. The board then opens on the state of today (delegated, 2026-12-24) |
| Slider whose dimension, or the values kept of it, change while it has moved or plays | Keep the rank / go back to the end | Back to its last position, still, as when it opens. The same rank on other values shows somebody nobody chose, and a play started on 24 days went on over 3 friends (delegated, 2026-12-24) |
| A line or bars whose slider moves their own axis | Hide the axis / stop the drawing | The drawing stops at the slider and the axis stays whole, so the month still to come stays visible (delegated, 2026-12-24) |
| Top of a scale | The next round number / the highest value | The highest value, with round numbers under it. In a low cell the next round number was 50 for a highest value of 23, and half of the drawing stayed empty (delegated, 2026-12-24) |
| Names of the bubbles | A legend / beside each bubble | Beside, or tied to it by a line where the place is taken, and `et 2 autres` for those with no room. One colour cannot carry a legend, and a number in its place would need a second look (delegated, 2026-12-24) |
| A bubble with no success | At zero / left out | Left out. A dot in the corner of the axes hides behind the others and says nothing, and the ranking already lists who has done nothing (delegated, 2026-12-24) |
| Titles of the bubble axes | None / the measures | The measures on both axes and `taille : réussites` beside the upward one. The title of a component can be written by its author, so without them nobody knows what the size says (delegated, 2026-12-24) |
| Bubbles in a low cell | Titles above and under / beside | Beside, one under the other, `↑ Points`, `→ Jours actifs`, `taille : réussites`, then `et 2 autres` when a line is left. The bubbles get the whole height, which a phone lacks and its width does not. In the lowest cells the numbers of the axes go before the drawing does, and the enlarged component gives them. A title without its whole height is left out, and a bubble is never larger than the room, so nothing is cut at any height (delegated, 2026-12-24) |
| Name of a bubble next to an axis | Over the axis / on one side | On one side. A name over a line makes the axis look broken (delegated, 2026-12-24) |
| Title of a wide component in a low cell | Up to three lines / one | One, cut, when three would leave the drawing under half of the cell. It reads whole once enlarged (delegated, 2026-12-24) |
| What goes first when a cell is too low | Everything smaller / the least useful first | The values of the legend, then its names, then the names and numbers of the axes, each whole. A text under 12 px reads as nothing, and two texts over each other read as less. The drawing takes the height they leave, and everything shows once the component is enlarged (delegated, 2026-12-24) |
| Reading a value on a heat map | A colour key / the value in each cell | The value in each cell where every one fits, else a key from 0 to the highest value. A number needs no comparison of colours. An empty cell stays blank, so the eye goes to what was done (delegated, 2026-12-24) |
| Order of rows and columns with names | As stored / largest first | Largest first over the whole slider, as for bars, in heat maps and 3D bars. The dark cells then gather in one corner, and the names a small cell leaves out are the smallest (delegated, 2026-12-24) |
| Long names under a heat map | Slanted / on two lines | On two lines, each second name tied to its column by a line, then cut. Two lines give each name twice the width of its column (delegated, 2026-12-24) |
| Names around 3D bars | On the floor / in two lists beside it | In two lists beside it, each name tied to its row by a line. They stay readable at every angle, where names on the floor would overlap as it turns (delegated, 2026-12-24) |
| Turning 3D bars | A few degrees / a full turn | A full turn, opening with the largest rows at the back. A bar hidden behind another can then always be seen, and the first view hides the least (delegated, 2026-12-24) |
| Colour of 3D bars | One colour / the steps of the heat map | The steps of the heat map, with their key. Depth makes heights hard to compare, and the colour says again what the height says (delegated, 2026-12-24) |
| Heat map or 3D bars whose slider moves their own axis | 0 / blank | Blank past the slider, while the axis stays whole. A 0 would say nobody did anything on a day not reached yet (delegated, 2026-12-24) |
| Where a colour is offered | Everywhere / where it reads | Never on a day or an hour, which have too many values, and on bars only for measures that add up, because stacked parts must make the total (delegated, 2026-12-24) |
| A stranger's write | 403 / 404 | 404 for everyone, admins included, so the answer never reveals that a draft exists (delegated, 2026-12-24) |
| Two devices of one author | Refuse the older / keep the last | Keep the last save. Refusing would lose what the author just typed, for a case one person controls (delegated, 2026-12-24) |
| What an admin gets back after refusing a board never published | An empty board / none | None. The board leaves their list, by the one rule that decides who sees what. An empty board would be a row with no name to hide on the screen (delegated, 2026-12-24) |
| What a filter may hold | Any text / the values of its dimension | The values of its dimension, each once: a January day, an hour, a limit. A wrong one would draw an empty chart nobody could explain. A member or a task keeps its identifier as given (delegated, 2026-12-24) |
| Heat map in a low cell | One row at full height / several thin rows | Several rows of 12 px, the key standing at their right, and `et 5 autres` on the line of the names under them. One row says nothing about who did what when, and a key above took the height of a row. Without 44 px, the names under it go and the rows stay (delegated, 2026-12-24) |
| A light in a low cell | Text over text / the text alone | Its text, cut to the lines that fit, and its comparison goes. The bulb and its text are what the author wrote it for (delegated, 2026-12-24) |
| 3D bars in a cell under 44 px | Drawn anyway / drawn flat | Drawn flat, as the heat map of the same values. Their names overlap at that height, and the colours already say what the heights say. They turn again once enlarged (delegated, 2026-12-24) |
| Accepting on a phone | Icons / named buttons | Named buttons under the board, because a published board cannot be removed (delegated, 2026-12-24) |
| Where `Proposer` sits | Under the board / beside its name | Beside its name. Under a full board of three versions it takes 14 px from each row of a phone, and a chart that already gives 32 px to its arrows then keeps one line of names. The name gives up width instead, and it reads whole on the copy that waits (delegated, 2026-12-24) |
| `Proposer` when the last copy already says the same | Greyed / absent | Absent, until the author changes something. The tab `En attente` or `Publié` beside it already says why, and a dead button would need a sentence (delegated, 2026-12-24) |
| What shows once a board is proposed | `Ma version` / the copy that waits | The copy that waits. The author sees what the admins see, and that it left (delegated, 2026-12-24) |
| `Réessayer` after a proposal that failed | Saves / proposes again | Proposes again what is on screen, until the author changes something. Saving alone would clear the message, and the author would believe the board was sent (delegated, 2026-12-24) |
| What an admin reads when their decision comes too late | The new copy alone / a sentence with it | `Cette proposition a changé entre-temps.`, over the current copy, or over the list when the board is gone. Without it a second touch would decide on a board they have not looked at, or they would believe their choice counted (delegated, 2026-12-24) |
| Where a board is deleted | A long press in the list / its own screen | `Ma version`, a bin beside the name, as for a component. It is absent once a version is published (delegated, 2026-12-24) |
| Deleting a component | At once / with a confirmation | With a confirmation, as for a board (delegated, 2026-12-24) |
| Adding a component | A `+` in each free cell, then its settings / a list of types first | A `+` in each free cell opens the nine types, and the component exists only once one is picked. Its settings then open on `Données`. Closing the list leaves nothing behind, as for the name of a board (delegated, 2026-12-24) |
| A type too wide for the cells left | Hidden / greyed | Greyed, as is a size that does not fit. The nine types stay in the same place, and the author sees that a bigger one needs room (delegated, 2026-12-24) |
| Settings kept when the type changes | Lost / remembered | Remembered until the next setting is touched. The author can try bubbles and come back to the same bars, which is how people pick a chart (delegated, 2026-12-24) |
| What a new type does with the dimension already chosen | Start over / place it | It is placed. A line, a heat map and 3D bars put time in X and keep the dimension in colour or in Y, so the chart still speaks of the same thing (delegated, 2026-12-24) |
| Picking in X the dimension already in Y or in colour | Refused / swapped | Swapped. The author most likely wants to turn the chart, and a refusal would need a sentence to explain it (delegated, 2026-12-24) |
| Title of a component while composing | Asked / proposed | The automatic title shows in grey in its place, and typing replaces it. A text has a title too, so none is lost when its type changes (delegated, 2026-12-24) |
| Band under a component of `Ma version` | The slider / the arrows | The two arrows that move it, and a pencil. The author tries the slider in the preview of the settings, where it is chosen. Both bands would leave no room for the drawing on a phone (delegated, 2026-12-24) |
| Touching a component of `Ma version` | Enlarge / edit | Edit. The preview is already the enlarged drawing, and one touch must do one thing (delegated, 2026-12-24) |
| What an arrow does | Swap in the list / move on the screen | It moves the component on the screen in use, and is absent when nothing would move. The order is shared by phones and computers, so a swap in the list can change nothing in sight (delegated, 2026-12-24) |
| Letting every value back in a filter | Untick each / `Tout` | `Tout` comes first in the list of values. It also clears a filter on a task that has left the month, which no longer has a name to untick (delegated, 2026-12-24) |
| Seeing that a component is filtered | Open the list / a count | A count on the tab and beside each dimension filtered. A forgotten filter would otherwise make a number look wrong (delegated, 2026-12-24) |
| Saving | A button / by itself | By itself, silent when it works. A failure shows its sentence and `Réessayer`, even offline, and what was typed is still there after leaving the board and coming back (delegated, 2026-12-24) |
| Cumulative at first | Off / on | On for a line and off for bars. A line over the month tells a race, and bars compare one day with another (delegated, 2026-12-24) |
| Condition of a new light | None / one ready | At least 100 points, with no text. It shows a lit or unlit bulb at once, and the author corrects a number instead of facing an empty form (delegated, 2026-12-24) |
| Typing the threshold of a light | Whole numbers / one decimal | One decimal, with a comma or a dot. What cannot be read yet stays in the field and the light keeps its last number (delegated, 2026-12-24) |
| `Ma version` once the month is over | Still composed / read only | Read only, because the API refuses every write from then on (delegated, 2026-12-24) |
| Assistants | Tools / none | None at first. The routes go in `TOOL_EXCLUSIONS` with the reason that a board is composed by eye (approved, 2026-12-24) |

**Out of scope:** copying a board, featuring one, comments and reactions, sharing outside the application, free queries, photos in a board, votes and refusal reasons as data, removing a published board.

## Architectural choices

No decision needs a new ADR: no dependency, no secret, no external service.

## Changes

### Types / domain model

```ts
type Dimension = 'day' | 'weekday' | 'hour' | 'member' | 'task' | 'limit' | 'proof' | 'proposer';
type Measure = 'points' | 'successes' | 'goal-share' | 'points-per-success' | 'members' | 'tasks' | 'active-days';

interface Slice {
  filters: readonly { dimension: Dimension; values: readonly string[] }[]; // starts empty, keeps everything. One entry a dimension at most
  slider: { dimension: Dimension; mode: 'until' | 'only' } | null;           // starts null. 'until' on a day or an hour only
}

// Every component also has: id, title ('' shows a title made from its settings), cells (1, 2 or 4).
type BoardComponent =
  | { kind: 'text'; text: string; isPoster: boolean }
  | ({ kind: 'number'; measure: Measure } & Slice)
  | ({ kind: 'light'; measure: Measure; comparison: '>=' | '<=' | '='; threshold: number; onText: string; offText: string } & Slice)
  | ({ kind: 'shares'; by: Dimension; measure: 'points' | 'successes' } & Slice)
  | ({ kind: 'bars'; x: Dimension; y: Measure; color: Dimension | null; isCumulative: boolean } & Slice)
  | ({ kind: 'line'; x: 'day' | 'weekday' | 'hour'; y: Measure; color: Dimension | null; isCumulative: boolean } & Slice)
  | ({ kind: 'bubbles'; by: Dimension; x: Measure; y: Measure; size: Measure } & Slice)
  | ({ kind: 'heat' | 'bars-3d'; x: Dimension; y: Dimension; measure: Measure } & Slice);

interface BoardContent { name: string; components: readonly BoardComponent[] } // 8 cells at most
type VersionOutcome = 'accepted' | 'refused' | 'replaced';

// GET    /api/boards                       -> { boards: BoardView[], members: BoardMember[] }
// POST   /api/boards                       BoardContent -> { board: BoardView }
// PUT    /api/boards/:id                   BoardContent -> { board: BoardView }, author only
// DELETE /api/boards/:id                   -> 204, author only, nothing published
// POST   /api/boards/:id/versions          BoardContent -> { board: BoardView }, author only, saves the draft and freezes it
// POST   /api/board-versions/:id/decision  { isAccepted: boolean } -> { board: BoardView | null }, admin only, null once the admin sees nothing of it
interface BoardMember { id: string; pseudo: string; goalPoints: number | null } // oldest account first
interface BoardView {
  id: string;
  author: { memberId: string; pseudo: string };
  published: BoardContent | null;
  waiting: { versionId: string; content: BoardContent } | null; // null for anyone but the author and the admins
  draft: BoardContent | null;                                   // null for anyone but the author
  isLastVersionRefused: boolean;                                // false for anyone but the author
}
```

Filters keep identifiers of members and tasks, never pseudos or titles. A day is `2027-01-24`, an hour `0` to `23`, a day of the week `1` for Monday to `7`, a proof `with` or `without`.

### Database changes

```sql
CREATE TABLE board (id, author_id, draft, created_at, updated_at);
CREATE TABLE board_version (id, board_id, content, submitted_at, decided_at, decided_by, outcome);
```

A version waits while `outcome` is null. The published one is the only `accepted`: accepting another turns it into `replaced`. A decision and a new proposal both update the board row in their transaction, so two of them at the same instant conflict and one is retried.

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| board | own record | Tableaux, `Créer` | "C'est ton dashboard", 2026-12-24. The screen is the one of the mockup, approved with the build |
| board_version | part of board | a board, `Proposer` | "tu peux modifier ta version à toi, mais tu peux pas modifier la version publiée", 2026-12-24. The screen is the one of the mockup, approved with the build |

### Files to change

```
apps/mois-des-darons/domain/                           // NEW: board types, closed lists, bounds, cell count
apps/mois-des-darons/api/src/boards/                   // NEW: controller, service, repository, schema, INVARIANTS.md
apps/mois-des-darons/api/src/database/migrations/      // NEW: the two tables
apps/mois-des-darons/api/src/mcp/tool-coverage.core.ts // UPDATE: the exclusions
apps/mois-des-darons/api/src/__test/                   // UPDATE: seeded boards in every state
apps/mois-des-darons/site/src/lib/                     // NEW: board queries, aggregation. UPDATE: navigation
apps/mois-des-darons/site/src/components/              // NEW: list, board, composer, one drawing per chart
apps/mois-des-darons/site/src/i18n/fr/common.json      // UPDATE
apps/mois-des-darons/VOCABULARY.md                     // UPDATE: board, component, version of a board
```

### Test strategy

- **Unit tests** at 100% on the pure files: each measure and dimension, filters, slider modes, cumulated values, the cell count, the light, the scale, and each chart's geometry. The points of a board without filters equal the points of the ranking.
- **Back-end tests on Postgres:** who reads a draft, a waiting copy and a published one; every write by a stranger; an admin route called by a member; a published copy unchanged after its author edits, proposes and is refused; a decision against a replaced copy; two decisions at once; every write after the end.
- **`/visual-validation`** walks each numbered step and each edge and error case at 375 by 667 and 1280 by 720, with the clock on 24 January. It checks that nothing scrolls but a list of the same elements, and drags a 3D chart with `scripts/phone.sh`. It drives input metrics only, so a green run does not say the boards are fun.
- **`/technical-validation`** reviews the diff.

## Production strategy

### Analytics

- **Input metrics:** the events `board_proposed` and `board_decided` with its outcome. No threshold, because the group is too small for one. Opening a board stays in the browser and sends no event.
- **Output metric:** the operator looks at the published boards at the end of January and asks the friends.

### Zero-defect strategy

- Expected refusals join the closed list of `competition-refusal-codes.types.ts` and are not reported.
- A stored board that no longer reads as valid is left out of the list and reported to Sentry with its identifier, so one bad board never empties the screen.
- **Manual smoke after deploy:** none required.
