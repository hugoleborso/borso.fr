# A concert's gear on a clickable 3D stage

## Goal

On concert day the five members unload and plug in gear together. The Gear page
of a concert shows the stage in 3D, so each member sees where an item stands,
what it plugs into, who has it and whether it is installed. Every member reads
and edits the same list from their own account. The operator set the goal and
the two fields, *who has it* and *installed*, on 2026-12-15.

The smallest change that meets it is five nullable columns on `gear_item`, one
scene file, and a second layout of the existing page.

## Who it is for

The members of the band, on a phone held in either direction during the
set-up, and on a computer while they prepare. A concert whose gear names no
stage object keeps today's page.

## Data

`gear_item` gains five nullable columns (measured: the table had a label, a
status, a member and a position).

| Field | Type | Meaning |
|---|---|---|
| `isInstalled` | boolean | The item is in its place and plugged in. Null in a row reads as false. |
| `stageObject` | one of `STAGE_OBJECTS` or null | The object of the 3D stage this item is. |
| `model` | text or null | What the item is, such as a brand and a size. |
| `placement` | text or null | Where it goes, in the band's words. |
| `note` | text or null | What to know before touching it. |

`STAGE_OBJECTS` is the list of object names in the scene file. Every sentence
about one concert lives in the database. The repository holds the scene and the
wiring only.

*Who has it* keeps the existing holding. `asked_of_venue` already means the
venue holds the item and no member does, so the stage page shows it under the
venue's name and the other pages keep their words. No fourth status is added.

## Behaviours

### The shared fields

1. `POST` and `PUT /api/gear-items/:sessionId` accept the five fields. An item
   created without them is not installed and has no stage object. A patch
   changes only the fields it names.
2. A change of holder and a change of *installed* are separate writes, so two
   members changing one each on the same item both keep their change.
3. A change made by one account shows for another account after a reload.
4. Copying the gear of an earlier concert keeps the label, the holding and the
   model. It drops the stage object, the placement and the note, and no copied
   item is installed. A fixed object of the venue is not copied and not counted.
5. The assistant tool `save_gear_item` sets `installed`.

### The page with a stage

6. When at least one item names a stage object, the page shows the 3D stage and
   a panel with two tabs, **Gear** and **Channels**. With none, the page is the
   status sections it was.
7. three.js loads only when a stage opens. No other page loads it.
8. The panel opens with one tile per holder, the members, the venue and
   *Nobody*, each with installed over total and a bar. A tile filters the
   list, lights that holder's objects and flies the camera back to *Audience*. A
   second tap clears the filter.
9. *Hide installed* removes installed rows from the list.
10. Each row carries the label, its channel and model, a *who has it* choice and
    an *installed* checkbox. Both save at once. A cable's row leaves its channel
    out, because its label carries it. The card shows it.
11. A tap on a row opens the item's card and flies the camera to the object. A
    tap on an object of the stage opens the same card.
12. The card carries the two fields, the placement, the cable length when the
    item is a cable, the note, and a link to each connected item. *Edit* opens
    the existing sheet.
13. The wall sockets and the ceiling lights belong to the venue. They open a
    card with no holder, no checkbox and no *Edit*, and count nowhere.
14. An item with no stage object stays in the list, and its card opens without
    moving the camera.
15. The **Channels** tab shows the console's note, then lists its inputs and
    outputs with their source.
    A tap opens the source's card.

### The stage

16. Seven views, *Audience*, *Top*, *Guitar*, *Drums*, *Piano*, *Bass* and
    *Console*, fly the camera there.
17. Dragging turns the camera, and the wheel or a pinch zooms. The arrow keys
    walk, and Shift walks faster. The arrows stay with a field, a tab or a
    dialog that has the focus.
18. Three toggles show and hide the cables, the names and the musicians.
19. Selecting an item lights its cables and dims the others. The gaffer lights
    the cables it holds down. The console lights every cable plugged into it.
20. A device that cannot draw 3D shows a sentence in place of the stage, and the
    list works.

### The three layouts

21. At 375 px wide, the stage sticks under the header and the list scrolls below
    it.
22. A phone turned to landscape gives the stage its full height, with the panel
    beside it. The page header and the tab bar leave, and a back control stays
    on the stage. The operator asked for this mode on 2026-12-15.
23. From 1024 px wide, the stage and the panel stand side by side under the
    header.

## Out of scope

- The setlist, which Pragma already has.
- Photographs of the venue, whose rights are not established.
- Editing the scene, the wiring or an item's stage object from the page.
- A second venue's stage.
- Filling the list of a real concert, which the operator runs after the merge
  from a script kept outside this repository.
