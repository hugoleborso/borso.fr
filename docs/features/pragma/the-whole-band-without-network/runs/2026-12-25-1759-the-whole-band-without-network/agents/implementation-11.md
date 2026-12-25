---
status: done
summary: With no network, every control of behaviour 14 is greyed with an offline icon and comes back by itself. Takes, Deezer and bar searches, free slots, the live vote, file choices, the friends of a past concert, passwords, passkeys and calendar feeds.
artifacts:
  - apps/pragma/site/src/components/atoms/OfflineGlyph.tsx
  - apps/pragma/site/src/components/atoms/OfflineStandIn.tsx
  - apps/pragma/site/src/components/atoms/Button.tsx
  - apps/pragma/site/src/components/atoms/IconButton.tsx
  - apps/pragma/site/src/lib/online-status.hook.ts
  - apps/pragma/site/src/needs-network.test.tsx
---

**Checked:** the 1,448 core tests the change touches pass. Typecheck, oxlint and oxfmt are clean on the changed files, and knip reports no unused code. No api/ or domain/ file changed, so the end-to-end tests were not run. On the seeded local app at 375 px, 16 views were opened with no network, then the account and free slots pages again with it. Every control of behaviour 14 on them was greyed with the icon, and those two pages came back by themselves. The picker of a setlist, the inspiration form and the form that sends a take file were not opened there.

**Unverified:** the sound itself. No bucket runs locally, so the player was checked greyed in the browser, and its return, its moments and its position only in component tests. Not checked on an iPhone. The greyed Deezer heading of the inspiration form has no test of its own. It is the code of the new song form, which has one.

What a member sees that the spec leaves open, chosen here:

- **A take that is playing when the network drops goes on.** It is greyed once it stops, and starts again where it stood when the network returns.
- **The row of a take still opens with no network**, because its comments are on the phone. Its play icon becomes the offline icon.
- **The title field of a new song, an inspiration or the setlist picker stays usable.** Only the line "From Deezer" shows the offline icon.
- **A panel whose data is not on the phone shows a grey box with the icon** in place of its content, with no sentence.
- **The link "Find a slot" and the link to the audience vote stay usable.** The page behind them shows the greyed part.
- **A file already chosen for a take can still be saved.** It joins the queue of takes, which is unchanged.

Choices to know in review:

- The icon carries `common.needsNetwork` as its name. On a button with an icon alone, that sentence is the description, so the button keeps its own name.
- The reads of these panels are disabled with no network. Without that, the red line "The latest data could not be loaded" repeated what the icon says.
- The excerpt of a song from Deezer is no longer asked for with no network, for the same reason. Its button is not greyed when the network drops after the page opened, because the spec does not name it.
- `online-status.hook.ts` moved from `components/molecules/` to `lib/`, because an atom may not import a molecule.
- The searches no longer say "no result" about a search nobody answered.

For slice 12: turning on the alerts of a phone also needs the network. The spec does not name it, so it is unchanged.
