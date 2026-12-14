# Hugo sets his own weekly focus, up to eight items, with three recommended

The Sunday focus screen (`/focus`) let Hugo keep three of Talos's candidates and nothing else. A priority Talos did not guess could not enter the focus, and a fourth one could not either. This change lets him type his own item and keep up to eight. Three stay the advice: past three, the screen says the week spreads thin, in the alert colour, without refusing it, and « Jour » draws the items past three with a dashed border.

## Data shape

- `apps/talos/domain/focus.core.ts` holds the two numbers: `RECOMMENDED_FOCUS_ITEMS = 3` and `MAXIMUM_FOCUS_ITEMS = 8`. Every limit below reads them.
- `focusItemsSchema` accepts 0 to 8 `FocusItem`s, unchanged otherwise (`{ title, why?, horizon?, topic? }`). `focusTitleSchema` is the title rule, exported so the screen applies the same one: trimmed, 1 to 300 characters, one line, no `|`, no `**`.
- `isFocusOverloaded(count)` is true when `count > RECOMMENDED_FOCUS_ITEMS`.
- `PUT /api/focus` and the memory operation `focus.replace` accept 8 items at most. A ninth refuses the call with the French message they already give.
- `memory_focus_item` keeps one row per rank, now ranks 1 to 8. `focus.replace` writes the eight ranks every time; a rank the new focus leaves empty gets an empty `title`, and `GET /api/focus` does not show it. No migration: `rank` is a plain integer primary key and the write is an upsert.

## S1. The focus screen starts from the current focus

- S1.1 `/focus` lists the current focus first, each item kept and ranked in its stored order, then the candidates of `GET /focus/candidates` that the focus does not already hold, in their order. A candidate whose title equals a focus item's, once both are trimmed and folded (case and accents), is not listed twice.
- S1.2 The subtitle reads « N/3 choisis » (« 1/3 choisi » for one), followed by « · semaine du <jour mois> » when the candidates carry a date. The title stays « Garde trois sujets ».
- S1.3 A tap on a free item keeps it and shows its rank; a tap on a kept item releases it and the next ranks move up. With eight kept, a tap on a free item does nothing.
- S1.4 « Valider le focus » is disabled with nothing kept and enabled from one kept item. It sends `PUT /focus` with the kept items in rank order, each with its `why`, `horizon` and `topic` when it has one, then opens « Jour ».
- S1.5 When `GET /focus` or `GET /focus/candidates` fails, the screen stays, with what the other read gave and the add row, and a notice « Chargement impossible » with « Réessayer » shows above the list. « Valider le focus » stays disabled while the current focus is unknown, so a focus Hugo has not seen is never overwritten. A read failing, a background refetch and a retry succeeding never release a kept item nor drop an own title Hugo added. When the current focus arrives after a retry, its items join the list kept and ranked first, as in S1.1, and the items Hugo kept follow them in tap order, each title listed once (folded). Eight stay the most: past eight, the last items Hugo kept are left free.

## S2. Hugo adds his own item

- S2.1 Under the list, a text field with the placeholder « Ton propre sujet » and a button « Ajouter » sit on one line.
- S2.2 « Ajouter » is disabled while the field is empty or holds only spaces, while its trimmed title equals one already in the list (folded, as in S1.1), and while it breaks the title rule (`|`, `**`, more than 300 characters).
- S2.3 Tapping « Ajouter », or Enter in the field, appends the trimmed title at the end of the list as a bare item (no reason, no horizon, no topic), keeps it at the next rank, and empties the field. With eight already kept, the item is appended and left free.
- S2.4 With no candidate and no current focus, the screen says « Talos n'a pas encore proposé de focus cette semaine », and Hugo can still add his own item and validate it.

## S3. Past three, the screen warns without refusing

- S3.1 With four to eight kept, the « N/3 choisis » count is in the alert colour and bold, and a danger notice « N sujets : au-delà de 3, ta semaine se disperse. » shows between the add field and « Valider le focus ». Validation stays enabled.
- S3.2 With three or fewer kept, the count is in the normal muted colour and the notice is absent. Releasing a fourth item removes the notice at once.

## S4. « Jour » shows the whole focus

- S4.1 The « Focus de la semaine » block of « Jour » shows every focus item, eight at most, in rank order, each as a chip: a rounded pill holding the weather dot of its topic and its title in bold, on the `surface` colour with a 1 px `line` border. The chips sit side by side and wrap onto the next line.
- S4.2 The first three chips have a solid border. From the fourth on, past `RECOMMENDED_FOCUS_ITEMS`, the border is dashed. No line counts the items or the advice of three.
- S4.3 The weather words (« avance sans toi », « à pousser », « bloqué ») are not shown on « Jour ». Each chip is a button whose accessible name holds the title, then the weather words when the topic has a weather. A tap on a chip opens the topic sheet as before, which still shows the weather words.
- S4.4 A long title wraps inside its chip and never overflows.
- S4.5 The « Focus de la semaine » label still opens `/focus`.

## S5. Layout at 375 px

- S5.1 At 375 × 812, `/focus` with eight kept items shows the title, the list (which scrolls on its own), the add row, the notice and « Valider le focus » with nothing cut and no horizontal overflow. The add row's field shrinks so « Ajouter » stays whole.
- S5.2 At 375 × 812, « Jour » with eight focus items shows every chip, with no horizontal overflow, a long title wrapping inside its chip.

## Resolved question

- `CONTRAT.md` says nothing on « Jour » scrolls at 375 × 812. Measured on the local dev server on 2026-12-13 with one row per item: three focus items fit (page 812 px high), four with the old « 4 sujets, 3 conseillés » line made the page 828 px, eight made it 1008 px. Hugo chose the chips (S4), which put several short items on one line, and dropped the count line. The "nothing scrolls" sentence of `CONTRAT.md` stays. Very long titles at eight items can still take a line each and make « Jour » scroll. That case is accepted, not prevented.

## Out of scope

- Reordering kept items other than by releasing and re-tapping them.
- Editing the title or the reason of an item once added.
- The « Semaine » view of « Jour », which another change owns.
- The agent side: the Sunday review still proposes candidates as before; it is free to propose more than three.

## Evidence

- Vitest, core project: the domain constants and `isFocusOverloaded`, the schemas at eight and nine items, `planFocusSlots` at eight ranks, the screen's pure helpers (`buildChoiceList`, `selectKeptCandidates`, `toggleCandidate` at eight, `readOwnTitle`, `addOwnCandidate`, `editHorizon`), and `App.focus.test.tsx` driving the screen, its failed reads and « Jour ».
- `/visual-validation` at 375 × 812 on S1 to S5, with eight items seeded through `PUT /api/focus` on the local dev server.
