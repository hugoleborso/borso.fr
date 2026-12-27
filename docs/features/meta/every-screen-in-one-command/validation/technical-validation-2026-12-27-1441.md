# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 20522b28c500fa9e417656d93ebc9f8e485aa986
- Run at: 2026-12-27T15:46:38Z
- Round: 1
- Reviewed: 80744e9ab5f0b5fe5aa7bc397b31ab6b8da9f1c8
- Touched workspaces: root tooling (`scripts/screens`, `scripts/browser/screens.ts`)

This is round 1 on the revision made since [the last report](technical-validation-2026-12-27-1236.md), which passed. It reads two commits, `d061dc2ce` and `6c249c990`, and the conflict resolution of the merge `80744e9ab`. The merge brought one commit of main, `9a2140d8e` (#617), whose own files are not reviewed here. The other rows of the spec stand in the earlier reports. No technical finding was dismissed.

0 use cases routed to /visual-validation; out of scope for this report. "Old" below is `layout-scan.ts` at the base, run on the same page as the new one, in the repository's Chromium.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviours 4 and 5, and A02 of the last report | A shape inside a group that is not displayed no longer moves the measured box of a control | scripts/screens/layout-scan.ts:328 | `shape.getClientRects().length > 0 &&`. **Run** on a control with a `display="none"` group, under an opaque block: old gives a false `cut … 4 % of it shows`, new gives `covered: 3 of 3 points`. | PASS |
| A02 | Behaviours 4 and 15 | A text is measured in the font the page draws, so the original cut of "À venir" is named | scripts/screens/layout-scan.ts:144 | ``canvas.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;``. **Run:** I took the top room off the header of Pragma's `HomePage.tsx` under the strip and ran `pnpm screens pragma --only '^/app$'`. New: `cut: text "À venir", 1 px past the top of the screen`, exit 1, the same entry as `spec/proof.md`. Old, on the same build: `no defect`, exit 0. | PASS |
| A03 | Behaviour 7 | The room of a field no longer loses its margins twice, and a hint is measured in its own style | scripts/screens/layout-scan.ts:485-490, 503 | `field.offsetWidth - sumOf(style.paddingLeft, …, style.borderRightWidth)` and `readInk(shown, field, isPlaceholder ? '::placeholder' : null)`. **Run:** a 68 px hint in an 80 px content box: old names it `in 20 px`, new says nothing. In a 60 px box both name it. A letter-spaced and an uppercase hint that overflow are named by new only. | PASS |
| A04 | Behaviour 7, "A field is too narrow … for its text" | The same, for a field in which the browser keeps room for a control of its own | scripts/screens/layout-scan.ts:485-487 | The new room does not take off the arrows of a number field, the cross of a search field or the arrow of a select. **Failing cases, run and pictured:** `<input type="number" value="12345">` 60 px wide, `font:16px serif;padding:0 5px`, shows "1234", and new says nothing (40 px of text, 46 px of room, `scrollWidth` 55 against `clientWidth` 46). `<input type="search" placeholder="First name">` 90 px wide shows "First nam", and new says nothing. Old named both, only because it took the margins off twice. A select "First names" 85 px wide shows "First nar", and neither names it. Non-blocking because no walked screen meets it: a temporary probe compared the text and the real room of each measured field in eight applications, borso-fr left out, and found no such cut. The probe did name the three cases above. Introduced: this branch. Fix size: one file. | FAIL (non-blocking) |
| A05 | Behaviour 13, "A page that draws no frame is still measured" | The last wait of the measure is bounded | scripts/screens/layout-scan.ts:615 | `setTimeout(resolve, 500);`. **Run** on a page with a list that scrolls and no frame: old had not answered after 3 s, new answers `[]` in 506 ms. | PASS |
| A06 | Behaviour 12 | After the merge, `scripts/browser/screens.ts` keeps the measures of the walk and the hidden controls main added | scripts/browser/screens.ts:72-76 | `browse('eval', HIDDEN_CONTROLS)` then `` browse('eval', `(${LAYOUT_SCAN})(${String(fits)})`) ``. **Run** with agent-browser on a page holding four defects: each of the six sizes prints `cut`, `squeezed field` and `covered`, and the four sizes that must fit also print `"Go" is partly hidden, 200 to 244 px`. | PASS |
| A07 | Behaviour 14, "every walk is clean" | On the new measure and the merged code | apps/*/test/screens/screen-walk.ts | `pnpm screens <app>`, build included, exit 0 and "no defect" for the nine: archipel 3144 measures, banana-rush 660, borso-fr 282, borsouvertures 3498, last-loop-lepin 3744, mois-des-darons 6570, pragma 7038, skull-king 1236, talos 2856. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `layout-scan.ts` and `scripts/browser/screens.ts` read in full. The branch's own commits change no file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` in this revision. | no finding | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nwE any` and `grep -nP '\bas (?!const\|unknown)'` on the changed scripts | the only matches are words in a test title and in the usage text | PASS |
| B03 | Lint, types and format | `pnpm exec oxlint --type-aware scripts/screens scripts/browser`, `pnpm run typecheck:tooling`, `pnpm exec oxfmt --check` on the same scripts | no error printed by any of the three | PASS |

## C. Tests pass

`<base>` is `20522b28c500fa9e417656d93ebc9f8e485aa986`. `scripts/pre-push-passed.sh <base>` printed no gate, so nothing was skipped on its account.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 3 files, 85 tests, `layout-scan.browser.test.ts` and `walk-screens.browser.test.ts` among them | PASS |
| C02 | root | `pnpm exec vitest run --changed <base> --coverage --reporter=verbose` | 0, 13 tests of `lint-rules/no-default-on-unread-data.test.js`, which came from main. The feature's tests are in C01. | PASS |
| C03 | the applications main changed | not run: their changes came with `9a2140d8e`, and the branch's commits in this revision touch no application. A07 opened their screens. | n/a | PASS |
| C04 | e2e | not run: no api/ or domain/ file changed by the branch's commits | n/a | PASS |

## D. Test coverage of spec

Each test below was also run on the old measure, where it fails.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: a control beside a group that is not displayed is not named | `says nothing for a control of a cropped picture beside a group that is not displayed` at scripts/screens/layout-scan.browser.test.ts:221, `expect(await scan(html)).toEqual([])` at :289 | PASS |
| D02 | 4 and 15: an accent cut in the drawn font is named on a page that lines its figures up | `names cut for an accent its own font draws too high, on a page that lines its figures up` at :143, `expect((await scan(html)).map((defect) => defect.kind)).toContain(kind)` at :172 | PASS |
| D03 | 4: an accent that has its room is not named on such a page | `says nothing for an accent its own font leaves room to, on a page that lines its figures up` at :229, assertion at :289 | PASS |
| D04 | 7: a hint wider than its field is named, in the letters of the hint | `names squeezed field for a hint wider than its field, in letters larger than the text` at :138, assertion at :172 | PASS |
| D05 | 7: a hint that fits between wide margins is not named | `says nothing for a hint that just fits between wide margins` at :225, assertion at :289 | PASS |
| D06 | 7: a number, a search hint or a choice cut beside the browser's own control is named | (none found). It would fail today, see A04. | FAIL (non-blocking) |
| D07 | 13: a page that draws no frame is measured, with a list that scrolls | `measures a page that draws no frame` at scripts/screens/walk-screens.browser.test.ts:144, `expect(measured).toHaveLength(12)` at :149 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Do the branch's commits write to a database or keep server state? | `git log --first-parent --no-merges --name-only <base>..HEAD` lists `scripts/screens/` and `docs/` only | PASS |

## Blocking findings

None.

## Non-blocking findings

- A04, D06 — a number, a search hint or a choice cut beside the arrows or the cross the browser draws is not named, and no test holds it. The number and the search hint were named before this revision.

## Notes

- The five minutes on a CI runner were not measured. The REST API of GitHub returned 0 workflow runs and 0 pull requests for the branch. Here, without the build, the longest walk in one piece took 271 s (Pragma, which CI splits in three). The longest one CI does not split took 131 s (Talos).
- Question: does a walk open the concert form of Pragma with 1000 friends for one member? `FRIENDS_PER_MEMBER_MAX` is 1000 and the field is 52 px wide on a phone (`ConcertEditForm.tsx`, `w-13` and `px-2`), while the fixtures I read give `friendsCountPerMember: {}` or `null`. I did not run that screen. This is code from before this revision.

## Verdict: PASS
