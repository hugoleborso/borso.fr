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
| 6. The alarm on a hidden field is unchanged | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | reports a focused input left under the keyboard |
