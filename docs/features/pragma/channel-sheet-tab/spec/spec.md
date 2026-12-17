# Channels tab on its own, with a text export

## Who it is for

The band reading the patch of a concert on the gear page. Today the **Channels**
tab sits under the 3D stage, which holds the top 42% of a phone screen, so the
channels never fit on one screen. The band also sends the patch to the sound
engineer and to each other on WhatsApp, and retypes it by hand. The operator
asked for both on 2026-12-17.

## Behaviours

1. On the **Channels** tab, the page shows no 3D stage. The tabs and the channel
   list take the width under the page header, up to the 960 px cap the gear
   page without a stage already uses.
2. On the **Gear** tab, the page is as it was: the stage, then the gear list.
3. A phone turned to landscape on the **Channels** tab keeps its page header and
   tab bar, because the full-height stage mode applies only while the stage
   shows.
4. A tap on a channel opens the **Gear** tab with the source's card and flies
   the camera to it, as it did before. Closing the card returns to the gear
   list.
5. The stage stays loaded, and keeps its last size, while the **Channels** tab shows, so going back to
   **Gear** does not load the scene again.
6. The **Channels** tab carries a *Copy the channels* button. It puts plain text
   on the clipboard and says *Channels copied.* for two seconds, or says the browser
   refused.
7. The text starts with a heading line, the word for channels and the concert's
   name. The console's note follows on its own line when there is one. Then a
   blank line, then one line per channel in the list's order, as
   `<channel> · <label>`, with ` (<model>)` when the item has a model. It has no
   markdown, so it reads the same pasted in WhatsApp.
8. Every visible string exists in French and English.

## Out of scope

- A separate route or URL for the tab.
- Exporting the gear list.
- Sharing through the system share sheet.
