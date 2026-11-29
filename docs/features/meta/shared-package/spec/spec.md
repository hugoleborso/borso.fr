# Shared package: what a player sees

The decision is recorded in [`docs/adr/2026-11-29T1315-shared-package.md`](../../../../adr/2026-11-29T1315-shared-package.md). This page lists only what a person using the sites can observe after it.

Six sites keep choices in the browser's local storage: banana-rush, borsouvertures, last-loop-lepin, pragma, skull-king and talos. The change moved how they read and write it. Nothing they show was meant to change, except that a damaged stored entry no longer costs the person the rest of what was saved.

## Assertions

1. On each of the six sites, a choice the site remembers survives a page reload. The language switch is the example on every site that has one: pick the other language, reload, and the page is still in it.
2. borsouvertures keeps its trainer settings across a reload: board side, board style, the evaluation bar and the move sound.
3. skull-king keeps the list of players a scorekeeper has entered across a reload.
4. banana-rush keeps a player's seat in a game across a reload, so the player is not asked to join again.
5. talos keeps the to-do list it last opened across a reload.
6. When one entry of a remembered list or map is damaged in storage (for example, one skull-king player record or one banana-rush session replaced by text that is not valid), reloading keeps every other entry and shows no error. Before the change, one damaged entry emptied the whole list.
7. When the whole stored value is damaged (not valid JSON), the site loads with its defaults and shows no error.
8. Every site still loads at 375 px wide with no horizontal scroll on the screens checked above.

## Sites

| App | URL | Sign-in |
| --- | --- | --- |
| banana-rush | http://localhost:5175/ | none |
| borsouvertures | http://localhost:5173/ | password `albin-countergambit-fixture` |
| last-loop-lepin | http://localhost:5174/ | admin PIN `lastloop` |
| pragma | http://localhost:5176/ | `hugo`, `lea`, `marc` or `sarah`, password `pragma-preview` |
| skull-king | http://localhost:5178/?game=BRIG | none |
| talos | http://localhost:5180/ | cookie `talos_session` printed by `scripts/dev-server.sh start talos` |
