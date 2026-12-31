# The test of each behaviour

| Behaviour | Test file | Test title |
| --- | --- | --- |
| 1. The tab bar stays at the bottom | `apps/pragma/browser/bottom-bars.browser.test.ts` | stay at the bottom of the screen under %s |
| 1. The same after a rotation | `apps/pragma/browser/bottom-bars.browser.test.ts` | follow a rotation before and after the visible area is announced |
| 2. The strip of page actions stays above it | `apps/pragma/browser/bottom-bars.browser.test.ts` | stay at the bottom of the screen under %s |
| 3. Both bars hide while a member types, then come back | `apps/pragma/browser/bottom-bars.browser.test.ts` | are hidden while a field is typed in, then come back at the bottom |
| 4. A sheet pads its content only while a field is typed in | `apps/pragma/browser/bottom-bars.browser.test.ts` | leave a sheet its whole height unless a field is typed in |
| 4. The padding is the height the keyboard takes | `apps/pragma/site/src/lib/visual-viewport.adapter.test.ts` | writes the height the keyboard takes |
| 5. The alarm reports the recorded losses | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports the bar lost in event %s |
| 5. The visible area never makes it report | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports nothing for a bar at the layout bottom under %s |
| 5. A finger that pulls or pushes the page makes it report nothing | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports nothing for the bar of an iPhone page %s by a finger |
| 5. On a zoomed page, a bar in place is not reported and a lost one is | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | tells a tab bar in place from a lost one on an iPhone %s |
| 5. Zoomed, the 2 px are multiplied by the zoom | `apps/pragma/site/src/lib/screen-placement.core.test.ts` | judges a tab bar %d px off on a page zoomed twice, whose figures are twice as coarse |
| 5. On a page held smaller than the screen, a bar in place is not reported and a lost one is | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | judges a tab bar %s on an iPhone page held smaller than its screen |
| 5. A bar iOS puts back as its keyboard closes is not reported | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports nothing for the bar iOS puts back within half a second |
| 5. A bar still lost 1 s later is reported | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports the bar that stays there, then stops looking |
| 5. Each breach has its own second | `apps/pragma/site/src/lib/screen-placement.core.test.ts` | gives each breach its own age, and forgets the one that ended |
| 5. Each report carries the zoom | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | says how far the page was zoomed, and gives the bar and the layout in one frame |
| 6. The alarm reports a field the keyboard hides | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports a focused input left under the keyboard |
| 6. The same on a page iOS has slid | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports a field under the keyboard of an iPhone whose page is scrolled |
| 6. A field in sight on an iPhone is never reported | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports nothing for a field in sight on an iPhone, in %s |
| 6. On a zoomed page, a hidden field is reported and one in sight is not | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | judges a field %s on an iPhone zoomed over its keyboard |
| 6. The rectangle is converted on iOS and kept in Chromium | `apps/pragma/site/src/lib/screen-placement.core.test.ts` | keeps a box already measured from the layout viewport, as in Chromium |
| 6. A field the member scrolls away is not reported | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports nothing when a %s scrolls it away |
| 6. The same on a zoomed page | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports nothing when the member scrolls it away on a zoomed page |
| 6. The page glides on after the finger, and the alarm waits for its end | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | waits for the page to stop gliding before it judges |
| 6. A field a script, the layout or the keyboard hides is reported | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports it when %s |
| 6. A field hidden before the member moved is reported | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports a field that was already hidden when the member moved the page |
| 6. A field back in sight, then hidden, is reported | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports it when the keyboard hides it again after the member brought it back |
| 6. The move is forgotten once he leaves the field | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | forgets the move once the member leaves the field |
