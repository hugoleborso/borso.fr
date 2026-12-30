# Provenance

`SKILL.md` and `LICENSE` are verbatim copies from https://github.com/blader/humanizer, by Siqi Chen, under the MIT licence.

- Upstream commit: `772ddef05eaca885ea74a24eb3ff56c96a200a3b`
- Skill version: 5.0.2

To update, download both files at a newer commit, read them whole, and change the two lines above. `page-shell.html` is ours. Vendoring follows [ADR-2026-10-12T2337](../../../docs/adr/2026-10-12T2337-impeccable-is-vendored-as-a-project-skill.md).

## How the skill applies here

- It covers what the operator reads: each artifact, each message, each notification. A document for agents follows `/writing-for-agents`.
- Its examples are English and the operator reads French. The patterns hold in both.
- A sentence is unclear to him when it is not concrete, never because it is technical. Say what happened, in the order it happened: the event, the element that reacted under its exact name, and its value before and after. A name alone is not enough. « `BoardStage` rend sa hauteur à chaque bandeau ajouté dans sa colonne » names a component and still leaves him to guess what a « bandeau » is and what the board does. Write « Une offre d'échange arrive. `GameDock` s'affiche sous `BoardStage`, et `BoardStage` passe de 824 à 700 px de haut ». What is on his screen takes the name he sees there.
- A comparison shows its difference when the page opens, with no button to press first. Mark on the picture what changed.

## The page he reads

Each artifact he reads starts as a copy of [`page-shell.html`](./page-shell.html): tabs at the bottom of the phone, toggles inside a tab, one screen each. Copy it to the scratchpad and replace each word in capitals. One `section.tab` is one tab, `data-open` counts the questions still open in it, one `.sub` is one toggle, and a `.mark` frames what changed on a picture. Its styles and script stay as they are, so every page behaves the same. Add only the drawing or the small simulation its subject needs.

- The heading of a tab says what it concludes.
- A picture, a diagram or something to press carries the idea, and the text under it is one or two sentences.
- What moves or takes time is shown moving, from a replay or a small simulation he can start.
- A tab fits the screen at 375 x 667 and at 1280 x 800. One list may scroll inside it.

Look at a screenshot of each tab and each toggle at both sizes, light and dark, before you publish.
