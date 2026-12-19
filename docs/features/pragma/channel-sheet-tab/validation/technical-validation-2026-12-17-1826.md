# Technical validation — Channels tab on its own, with a text export

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, passed as `none`)
- Branch: claude/quirky-allen-ltmsgr
- Base: 0bffcc0b645197d57ebee046b75e64a72a45d74b
- Run at: 2026-12-17T18:31:15Z
- Round: 1
- Reviewed: 74aeb199973e1e24fce70918bffd5c8767b95fd0
- Touched workspaces: @borso-app/pragma (site only)

The spec is in the short form (*Who it is for*, *Behaviours*, *Out of scope*). Category A and D rows are built from its eight *Behaviours* bullets, files taken from the diff. The *Out of scope* bullets are deferrals and get no row. No merge commit sits above the base (`git rev-list --merges` printed nothing).

4 use cases routed to /visual-validation; out of scope for this report (D02, D04, D06, D10).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | Channels tab shows no 3D stage | apps/pragma/site/src/components/organisms/GearStageBoard.tsx:162,173-174 | `const isStageShown = tab === 'gear';` / `<div hidden={!isStageShown}` (Tailwind preflight `[hidden]... { display: none !important; }` wins over `sticky`) | PASS |
| A02 | Behaviour 1 | Tabs and channel list take the full width and height under the header | GearStageBoard.tsx:167-171 | `isStageShown ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] ...' : 'max-w-[960px]'` (no grid column, no 42svh stage above) | PASS (layout routed to /visual-validation, see Notes on `max-w-[960px]`) |
| A03 | Behaviour 2 | Gear tab is as it was, stage then gear list | GearStageBoard.tsx:166-171,196 | `data-gear-stage={isStageShown ? '' : undefined}` with the old grid classes kept for `isStageShown`; `{isStageShown ? gearList : channelList}` | PASS |
| A04 | Behaviour 3 | Landscape on Channels keeps the header and tab bar | GearStageBoard.tsx:166; apps/pragma/site/src/styles/tokens.css:27-29 | `data-gear-stage={isStageShown ? '' : undefined}`; variant is `html:has([data-gear-stage]) & { @slot; }`, so `stage-landscape:hidden` on the PageHeader (SessionGearPage.tsx:109) no longer applies on Channels | PASS |
| A05 | Behaviour 4 | A tap on a channel opens Gear with the card | GearStageBoard.tsx:67-70,159 | `const showOnStage = (key: string): void => { setTab('gear'); select(key); };` / `<StageChannelList rows={channelRows} note={consoleNote} onSelect={showOnStage} />` | PASS |
| A06 | Behaviour 4 | Closing the card returns to the gear list | GearStageBoard.tsx:186-196 | `selectedItem === null ? (<> <SectionTabs ... value={tab} .../> {isStageShown ? gearList : channelList}` with `tab` already `'gear'` from `showOnStage` | PASS |
| A07 | Behaviour 5 | Stage stays loaded on Channels | GearStageBoard.tsx:173-185 | `<div hidden={!isStageShown} ...> <ConcertStage bridge={bridge} load={load} ...` rendered unconditionally, only hidden | PASS |
| A08 | Behaviour 6 | Copy button puts plain text on the clipboard, says *Channels copied.* for two seconds, or says the browser refused | GearStageBoard.tsx:145-157; apps/pragma/site/src/lib/copy-text.hook.ts:6,19-21 | `<Button variant="secondary" icon="copy" onClick={copyChannels}>`; `const COPY_FEEDBACK_MS = 2000;` / `setFeedback(isCopied ? 'copied' : 'failed');` / `window.setTimeout(() => setFeedback(null), COPY_FEEDBACK_MS);` | PASS |
| A09 | Behaviour 7 | Heading line is the word for channels and the concert's name | GearStageBoard.tsx:137; en.json `"channelsHeading": "Channels · {{concert}}"`; SessionGearPage.tsx:73 | `heading: t('gear.stage.channelsHeading', { concert: props.back.label })`; `const back = { to: ..., label: labelOf(session) };` (i18n `escapeValue: false` at i18n.setup.ts:24, so no HTML entity reaches the clipboard) | PASS |
| A10 | Behaviour 7 | Note on its own line when present, then a blank line, then `<channel> · <label>` with ` (<model>)` when a model exists, in list order | apps/pragma/site/src/routes/sessions/gear-stage.core.ts:290-299; GearStageBoard.tsx:132,139,159 | `const header = note === null ? [heading] : [heading, note];` / `return [...header, '', ...rows.map(formatChannelLine)].join('\n');` / `: \`${channel}${CHANNEL_SEPARATOR}${label} (${model})\``; the export and the list read the same `channelRows` | PASS |
| A11 | Behaviour 7 | No markdown | gear-stage.core.ts:290-299 | only heading, note and the `·` separated lines are joined; no `*`, `_` or list marker is emitted | PASS |
| A12 | Behaviour 8 | Every visible string in French and English | en.json / fr.json `gear.stage.*` | `"copyChannels": "Copier les pistes"`, `"channelsHeading": "Pistes · {{concert}}"`, `"channelsCopied": "Pistes copiées."`, `"copyChannelsFailed": "Le navigateur a refusé la copie."` with the four English keys; `i18n-parity.core.test.ts > the shipped catalogs are in parity` passed | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 7 changed `.ts`/`.tsx` files | no output, exit 0 | PASS |
| B02 | No abbreviations / 1-letter locals; names say the result | read in full | `showOnStage`, `copyChannels`, `channelRows`, `consoleNote`, `formatChannelSheet`, `formatChannelLine`, `useCopyText`, `copyAndTell`; none found | PASS |
| B03 | Magic numbers and strings are constants | read in full | `COPY_FEEDBACK_MS = 2000` (copy-text.hook.ts:6); separator reuses `CHANNEL_SEPARATOR` (gear-stage.core.ts:292); `'\n'` and `''` are the format itself | PASS |
| B04 | No assertion beyond `as const`/`as unknown`, no `any` | `grep -nP '\bany\b'` and `grep ' as '` on changed files | none in source; test uses `] as const` (gear-stage.core.test.ts:282) | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read in full | no indexed access added | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B07 | Standards checklist (00-principles, annotations): "`@Feature`" is a parsed annotation | read in full | `/** @Feature setlists */` at apps/pragma/site/src/lib/copy-text.hook.ts:1, a hook now shared by the gear page (`@Feature sessions`, GearStageBoard.tsx:1) and the setlist pages; Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B08 | Standards checklist (01-naming): file name says what it holds; `format…`/`use…` verbs return what they say | read in full | `copy-text.hook.ts` exports `useCopyText`; `formatChannelSheet` returns `string` | PASS |
| B09 | Standards checklist (01-naming): comments document what code cannot say | read in full | no comment added besides `// @FollowsBlueprint hook-timer-owned-by-handlers` | PASS |
| B10 | Standards checklist (02): `.core.ts` vs `.utils.ts` | read in full | `formatChannelSheet` sits in `gear-stage.core.ts`, a band-domain word (channels of the console) | PASS |
| B11 | Standards checklist (05): route composes organisms, owns no layout primitive; no explanatory button labels | read in full | SetlistEditorPage.tsx:89-93 and SetlistOrderPage.tsx:63-67 only rewire the hook; button label `Copy the channels` beside `icon="copy"` | PASS |
| B12 | Standards checklist (08): flow sizes on `svh`; more than two variants via `cva` | read in full | no new `dvh`; the container class ternary has two variants (GearStageBoard.tsx:167-171) | PASS |
| B13 | Standards checklist (09): key path names screen and element | read in full | `gear.stage.copyChannels`, `gear.stage.channelsHeading`, `gear.stage.channelsCopied`, `gear.stage.copyChannelsFailed` | PASS |
| B14 | Standards checklist (10): test names state behaviour and condition | read in full | `lists the channels without the stage, each opening its item on the stage`, `says the browser refused the copy`, `puts the console note under the heading` | PASS |
| B15 | Blueprint marker | `pnpm exec tsx .claude/skills/blueprint/blueprint-indexing.ts --check` | exit 0, "Annotations are complete"; copy-text.hook.ts copies `hook-timer-owned-by-handlers` the way the deleted hook did | PASS |
| B16 | knip | `pnpm exec knip --workspace apps/pragma` | no output | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 0bffcc0b645197d57ebee046b75e64a72a45d74b --coverage --reporter=verbose` | 0; 84 files, 559 tests; ran `SessionGearPage.test.tsx` (21 incl. the 3 new), `gear-stage.core.test.ts` (incl. `formatChannelSheet` x2), `SetlistOrderPage.test.tsx`, `i18n-parity.core.test.ts`; coverage `All files 100 / 100 / 100 / 100` | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 0bffcc0b645197d57ebee046b75e64a72a45d74b apps/pragma` | 0; `gear-stage.core.ts` 162 killed, 0 survived, score 100.00 | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | loop over `find apps/pragma -name '*.utils.ts'`: none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: Channels tab shows no 3D stage | `it('lists the channels without the stage, each opening its item on the stage')` at apps/pragma/site/src/routes/sessions/SessionGearPage.test.tsx:387; `expect(screen.queryByRole('region', { name: 'Stage in 3D' })).toBeNull();` (:392) | PASS |
| D02 | B1: tabs and list take full width and height | layout at a width | routed to /visual-validation |
| D03 | B2: Gear tab shows the stage then the gear list | same test, :395 `expect(screen.getByRole('region', { name: 'Stage in 3D' })).toBeTruthy();` once back on Gear; existing gear-tab tests (`counts what is installed per holder...`) keep the list | PASS |
| D04 | B3: landscape on Channels keeps header and tab bar | media query on a device orientation; structural part is `data-gear-stage={isStageShown ? '' : undefined}` (GearStageBoard.tsx:166) | routed to /visual-validation |
| D05 | B4: tap on a channel opens Gear with the source's card | SessionGearPage.test.tsx:393-394 `fireEvent.click(screen.getByRole('button', { name: /Micro voix/ })); expect(screen.getByRole('article', { name: 'Micro voix' })).toBeTruthy();` | PASS |
| D06 | B4: ... and flies the camera to it | camera motion in WebGL | routed to /visual-validation |
| D07 | B4: closing the card returns to the gear list | SessionGearPage.test.tsx:396-397 `fireEvent.click(screen.getByRole('button', { name: 'The whole list' })); expect(screen.getByRole('tab', { name: 'Gear', selected: true })).toBeTruthy();` | PASS |
| D08 | B5: stage stays loaded on Channels | **structural:** `<ConcertStage bridge={bridge} load={load} .../>` is rendered on both tabs inside `<div hidden={!isStageShown}>` (GearStageBoard.tsx:173-185); nothing unmounts it on a tab change | PASS |
| D09 | B6: copy puts plain text on the clipboard and says *Channels copied.* | `it('copies the channels as plain text, and says so')` at SessionGearPage.test.tsx:400; `expect(await screen.findByText('Channels copied.')).toBeTruthy();` (:407) and `expect(writeText).toHaveBeenCalledWith(...)` (:408) | PASS |
| D10 | B6: ... for two seconds | timing | routed to /visual-validation |
| D11 | B6: or says the browser refused | `it('says the browser refused the copy')` at SessionGearPage.test.tsx:415; `expect(await screen.findByText('The browser refused to copy.')).toBeTruthy();` (:422) | PASS |
| D12 | B7: heading line is the word for channels and the concert's name | page test asserts `/^Channels · .+\n.../` (SessionGearPage.test.tsx:410); the core test passes the heading in ready-made (`heading: 'Channels · Gig'`, gear-stage.core.test.ts:285). Probe: `{ concert: props.back.label }` changed to `{ concert: venueName }` at GearStageBoard.tsx:137 → the heading reads `Channels · Punk Paradise` instead of the concert's label, and `copies the channels as plain text, and says so` still passes (1 passed). No assertion pins the concert's name | FAIL (blocking) |
| D13 | B7: console note on its own line when there is one | `it('puts the console note under the heading')` at gear-stage.core.test.ts:290; `.toBe('Channels\nBring XLR\n')` (:291-292); page regex `\nLa piste 5 est HS\n` (SessionGearPage.test.tsx:410) | PASS |
| D14 | B7: no note line when there is none | `it('writes the heading, a blank line, then one line per channel with its model')` at gear-stage.core.test.ts:284; `.toBe('Channels · Gig\n\n1 · Guitar amp mic (SM57)\nM1 · Centre monitor')` (:285-287) with `note: null` | PASS |
| D15 | B7: blank line, then one line per channel in list order as `<channel> · <label>` | same test, :285-287 (rows `1` then `M1` kept in order); the page passes the list's own `channelRows` (GearStageBoard.tsx:132,139,159) | PASS |
| D16 | B7: ` (<model>)` only when the item has a model | same test, :285-287 `1 · Guitar amp mic (SM57)` beside `M1 · Centre monitor` for `model: null`; page `3 · Micro voix \(Micro dynamique\)` (SessionGearPage.test.tsx:410) | PASS |
| D17 | B7: no markdown | **structural:** `formatChannelSheet` joins only heading, note and `formatChannelLine` output with `'\n'` (gear-stage.core.ts:297-299), and the exact-string `toBe` at gear-stage.core.test.ts:285 fails on any added marker | PASS |
| D18 | B8: every visible string in French and English | `the shipped catalogs are in parity` in apps/pragma/site/src/i18n/i18n-parity.core.test.ts, run in C01 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep shared state? | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` is empty; the only new state is React `useState` in `useCopyText` (copy-text.hook.ts:17), per component instance in the browser, and no module-level `let`/`new Map`/`new Set` was added | PASS |

## Blocking findings

- D12 — no test pins the concert's name in the export's heading line; swapping `props.back.label` for `venueName` at GearStageBoard.tsx:137 keeps every test green. Replace `.+` in the regex at SessionGearPage.test.tsx:410 with the label the page renders for the test concert.

## Non-blocking findings

- B07 — `copy-text.hook.ts:1` keeps `@Feature setlists` while the gear page now uses it too.

## Notes

- The branch also refactors the setlist "Copy order" pages onto the new `useCopyText` (SetlistEditorPage.tsx:89-93, SetlistOrderPage.tsx:63-67) and deletes `copy-setlist-order.hook.ts`. The spec names neither, so the spec is incomplete there. Behaviour looks equal (the text is still formatted at click time), but no test in `apps/pragma/site/src` clicks "Copy order" (`grep -rn "Copy order\|onCopyOrder" --include=*.test.tsx` finds nothing), on main or here. Should that path get a page test now that the hook behind it changed?
- `docs/standards/blueprint-subjects.json` drops the deleted hook's entry but records none for `apps/pragma/site/src/lib/copy-text.hook.ts`. `blueprint-indexing.ts --check` exits 0, so no gate needs it. Is a missing entry for a new marker meant to be allowed?
- Behaviour 1 says "full width". The Channels container is `max-w-[960px]` (GearStageBoard.tsx:170), the same cap as the non-staged gear page, so a desktop wider than 960 px leaves space on the right. At 375 px it is full width. Is the cap the intent? /visual-validation sees it.
- While hidden, the stage's canvas sits in a `display: none` box. Does `ConcertStage` resize its renderer when it is shown again, so the scene does not come back at a zero or stale size? Only a browser can show it; it belongs with D06 in /visual-validation.
- Two quick taps on the copy button within two seconds: the first timer clears the second message early. Same behaviour as the deleted setlist hook, and the spec says nothing about repeated taps.

## Verdict: FAIL
