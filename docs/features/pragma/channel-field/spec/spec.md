# A channel field in the gear sheet

## Who it is for

The band patching a concert in Pragma. A channel is set today only through the
API's `stageObject`, so the **Channels** tab stays empty for a concert patched
from the app (visual validation of the PR #525 sweep, row 21 of
`docs/features/pragma/channel-sheet-tab/validation/visual-validation-2026-12-17-1834.md`).
The operator chose on 2026-12-18 to add a channel field to the add and the
edit form.

## Data

No schema or API change. A channel is the `source` of an entry of
`STAGE_CHANNELS` (`apps/pragma/site/src/lib/stage-wiring.core.ts`), so setting
an item's channel sets its `stageObject` to that source. `gearItemCreateSchema`
and `gearItemUpdateSchema` already accept `stageObject`
(`apps/pragma/api/src/gear-items/gear-items.schema.ts`).

## Behaviours

1. The gear item sheet, in both its add and its edit form, has a **Channel**
   field after the holder choice.
2. Its options are *No channel*, then one option per channel source of
   `STAGE_CHANNELS`, in the order of its first channel, each written
   `<its channels> · <what plugs into it>`, for example `3 · Lead vocal mic` or
   `A1 · A2 · Keyboard` for a source with two channels. One option per source,
   because the value saved is the source's `stageObject`, so the form reopens
   on what the band picked. Each source has a name in French and English.
3. A channel another item of the same concert already holds is not offered,
   because the Channels tab shows one item per channel. The edited item's own
   channel stays offered.
4. Saving a new item with a channel creates it with that channel's
   `stageObject`. It then shows on the Channels tab, and a tap on it flies the
   camera to that source, as for any item on that channel.
5. Editing an item opens the field on its current channel, or on *No channel*
   when its `stageObject` is not a channel source. Saving without touching the
   field leaves `stageObject` as it was, so an item placed on the console or a
   cable keeps its place. Picking *No channel* on an item that had a channel
   clears its `stageObject`.
6. Every visible string exists in French and English, and the sheet works at
   375 px wide.

## Out of scope

- Placing an item on a stage object that carries no channel (a stand, a cable,
  the console) from the sheet.
- Changing which source a channel number belongs to.
