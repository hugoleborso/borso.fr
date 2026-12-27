---
status: done
summary: The invitation shows the level of each robot again, the rules open over the live sea, and a refused action closes the build panel that covered its sentence.
artifacts:
  - apps/archipel/site/src/components/organisms/JoinScreen.tsx
  - apps/archipel/site/src/components/organisms/RulesViewer.tsx
  - apps/archipel/site/src/components/atoms/ScreenView.tsx
  - apps/archipel/site/src/components/organisms/BottomNavigation.tsx
  - apps/archipel/site/src/components/organisms/GameScreen.tsx
  - apps/archipel/site/src/lib/refused-send.hook.ts
  - apps/archipel/browser/short-phone.browser.test.ts
  - apps/archipel/VOCABULARY.md
  - docs/features/archipel/core-game/spec/spec.md
---

The two blocking rows and the three others are fixed. The level icon stands under the face of its robot, and a test with two levels holds it.

One note of the report was a defect. On a wide table the build panel of a cities game starts at 352 px at 1280 by 720, and the refused sentence at about 359 px. The panel now closes on a refusal.

The other notes are dismissed, with their reasons in the message of the commit that closes the panel.

Measured on this tree:

- The changed core tests pass (368), and the whole browser suite too (241).
- The mutation run left no survivor (20 killed, one that does not compile). It covers `refused-send.hook.ts` alone, the one file it picked.
- The coverage report of the changed files printed no file, so it proves nothing here.
- The invitation with four robots and the rules were looked at at 375 by 540, 375 by 667 and 1280 by 800. The page check printed nothing.

No e2e test was run, because nothing changed under `api/` or `domain/`.

For the visual validation: the refusal on a wide table was tested without a browser, and not looked at.
