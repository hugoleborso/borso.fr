# Every borso.fr screen fits

## Goal

A visitor sees each screen of borso.fr whole, on a phone and on a laptop. Two screens change, the control
panel of the Mondrian studio and the page of the twelve labours.

## Measured today

Measured on 2026-12-23 on the local site, in French. The view is 667 px high at 375 px wide and 720 px high at 1280 px wide.

| Screen | Width | Content | View | What overflows |
| --- | --- | --- | --- | --- |
| Mondrian, *Studio* panel | 375 | 1293 | 586 | Title, two paragraphs, three groups of controls, two buttons |
| Mondrian, *Studio* panel | 1280 | 1288 | 720 | The same, always open on the left |
| The twelve labours, December 2026 | 375 | 1703 | 667 | The whole page, and the row of months sideways, 2008 px in 335 |
| The twelve labours, December 2026 | 1280 | 1563 | 720 | The whole page |
| The twelve labours, May 2025, the tallest on a phone of the ten months opened | 375 / 1280 | 2637 / 1839 | 667 / 720 | The whole page |

The home page is really read by this measure. It has a hidden overflow, so its height alone proves nothing. Its 14 visible elements were compared one by one with the edges of the view, and none crosses them, with the menu shut or open.

8 texts pass 80 characters by the gate's measure.

## Product choices

- **The studio panel gets three tabs, *Composition*, *Palette* and *Animation*.** They use the segmented buttons the panel already has. Rejected: tightening only, because the controls alone pass the height of both screens.
- **The two paragraphs of the panel go.** You no longer read what De Stijl is, nor the studio note. The hint on how to compose stays under the painting. Rejected: a text viewer, for texts that change nothing you can do. One line is lost with the note, the one that says *Cascade* rearranges the painting by itself. Pressing *Cascade* shows it.
- **The twelve labours read in two tabs, *The month* and *The year*.** You open on the month and its challenges, and the score of the year is one tap away. Rejected: one long page. The no-scroll rule holds on every application, and only the challenges of a month are one list.
- **The hint *click to bring into focus* goes from the months of the twelve labours.** It is wrong on a phone, where nobody clicks, and the months are buttons.
- **The notes of the twelve labours are shortened, not removed.** Every distance, time and name stays. Rejected: leaving them, because the length gate stops the next change to any of them.

## Behaviours

The same gestures are filmed before and after, at 375 x 667 and at 1280 x 720. No data is needed. "Try to scroll" means one drag up on the phone and one wheel turn on the laptop.

1. **Mondrian, *Studio* panel.** The panel shows its title, the three tabs, the controls of the chosen tab, then *Compose* and *Download*, which stay in reach from every tab. It opens on *Composition*. The five custom colours fit in *Palette*. Nothing scrolls at either size. Every control keeps its name, because `StudioRail.test.tsx` renders the panel, and stays at least 44 px high.
   *Video path:* open `http://localhost:5176/art/mondrian/?seed=9DE54276&palette=classic`, tap *Atelier* on the phone (the panel is already open on the laptop), try to scroll, tap *Palette*, *Libre*, then *Animation*.
2. **Date request.** The *Close* button is 43 px high today and becomes 44 px.
   *Video path:* open `http://localhost:5176/`, open the menu, tap *Demande de date*, tap *Fermer*.
3. **Shorter texts.** Each text below reads as written here, in both languages. These keys are deleted: `mondrian.subtitle-before-de-stijl`, `mondrian.subtitle-de-stijl`, `mondrian.subtitle-after-de-stijl`, every key under `mondrian.credit` and `twelve-labours.filmstrip.hint`.
   *Video path:* open `http://localhost:5176/12-travaux/`, read *Le projet*, tap *07* in the row of months, read the note.

4. **The twelve labours.** The title, the edition and the two tabs stay at the top, smaller than today. *The month* opens first. It shows the twelve months, all visible without sliding at both sizes, and the challenges of the chosen month as one list, the only thing that scrolls. *The year* shows the project line, the score of the edition and what else the page says of the year, and nothing scrolls. Every challenge, photo, note, figure and edition of today stays reachable. A change of month or edition keeps the tab.
   *Video path:* open `http://localhost:5176/12-travaux/`, try to scroll, pick May of the 2025 edition, scroll the challenges, tap *The year* (before: scroll up to the score).

Texts of behaviour 3:

| Key | Today, EN / FR | English | French |
| --- | --- | --- | --- |
| `twelve-labours.project.description` | 100 / 85 | Twelve challenges a year, one a month, set in January and written up as I go. | Douze défis par an, un par mois, fixés en janvier, consignés au fil de l'année. |
| `twelve-labours.edition.2025.january.daily-sport.note` | 73 / 92 | A locked back mid-month broke the streak; I made the days up in February. | Dos bloqué au milieu du mois, série coupée ; j'ai rattrapé des jours en février. |
| `twelve-labours.edition.2025.june.monte-cristo.note` | 83 / 80 | Sea race cancelled: 5 km in a pool instead, then views over the calanques. | Course en mer annulée : 5 km en piscine à la place, puis vues sur les calanques. |
| `twelve-labours.edition.2025.october.free-diving.note` | 108 / 91 | 10 m in the pit (the maximum), 50 m dynamic. Wonderful, easier than expected. | 10 m en fosse (max autorisé), 50 m en dynamique. Génial, plus facile que prévu. |
| `twelve-labours.edition.2026.february.early-nights.note` | 82 / 76 | Three weeks out of four. A real change of life; good to wake with no alarm. | 3 semaines sur 4. Sacrés changements de vie ; sympa de se lever sans réveil. |
| `twelve-labours.edition.2026.june.montecristo.note` | 80 / 86 | A 5 km open-water swim in Marseille with Salomé. My neck was wrecked after. | 5 km en eau libre à Marseille, avec Salomé. Le cou complètement KO en sortant. |
| `twelve-labours.edition.2026.july.half-marathon.note` | 125 / 124 | Early July: blew up in the heat. 1h30 became 1h35 for a second try, end of July. | Début juillet : coup de chaud. De 1h30 à 1h35 pour l'essai de fin juillet. |

## Out of scope

These screens already conform at both sizes and keep their layout.

- The home page, its menu and the date request, apart from the height of one button.
- The Mondrian painting, on 80 compositions in a row at each size.
- *Maman* and *Les sœurs*. The drawings that float past the edge of *Les sœurs* are its animation.
