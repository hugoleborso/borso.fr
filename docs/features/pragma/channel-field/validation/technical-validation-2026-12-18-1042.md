# Technical validation — A channel field in the gear sheet

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, no plan by design)
- Branch: claude/lessons-from-pr-525
- Base: a3004de980e35e4e195af70f736b8eba23430246
- Run at: 2026-12-18T10:47:26Z
- Round: 1
- Reviewed: ca10bbcb24c09776317cd6b9ab2aa79f251b2837
- Touched workspaces: @borso-app/pragma (site only)

The spec is in the short form (*Data*, *Behaviours*, *Out of scope*). Category A and D rows are built from its six *Behaviours*, split where a bullet makes two claims, and from its *Data* paragraph. Files are taken from the diff. No merge commit sits above the base (`git rev-list --merges` printed nothing). Out of scope bullets are deferrals and get no row.

2 use cases routed to /visual-validation; out of scope for this report (the camera flight on a Channels tab tap, behaviour 4, and the sheet at 375 px, behaviour 6).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data | No schema or API change; the channel is sent as `stageObject` | git diff --stat on `apps/pragma/api`, `apps/pragma/domain` | Diff touches only `apps/pragma/site/` files. `gear-items.queries.ts:29` `readonly stageObject: GearItemRecord['stageObject'];` and `:33` `Pick<GearItemRecord, 'label' \| 'status' \| 'memberId' \| 'isInstalled' \| 'stageObject'>` | PASS |
| A02 | Behaviour 1 | Add and edit forms both have a Channel field after the holder choice | apps/pragma/site/src/components/organisms/GearItemSheet.tsx:210-218 | `</RadioGroup>` ... `<label className={composeClassName(LABEL_CLASS, 'mt-2')} htmlFor="gear-item-channel">` `<form.Field name="channelChoice">` `<select` (one JSX path for both `initial === null` and an edited item) | PASS |
| A03 | Behaviour 2 | Options are No channel, then one per source of `STAGE_CHANNELS` in the order of its first channel | apps/pragma/site/src/routes/sessions/gear-channel.core.ts:37-38, 53; GearItemSheet.tsx:225-226 | `return STAGE_CHANNELS.findIndex(({ source }) => source === stageChannel.source) === index;` / `return STAGE_CHANNELS.filter(isFirstLineOfItsSource)` / `<option value={NO_CHANNEL_CHOICE}>{t('gear.channelField.none')}</option>` / `{channels.map(...)` | PASS |
| A04 | Behaviour 2 | Each option is written `<its channels> · <what plugs into it>`, e.g. `A1 · A2 · Keyboard` | gear-channel.core.ts:41-44; GearItemSheet.tsx:228 | `.map(({ channel }) => channel)` `.join(CHANNEL_SEPARATOR);` / `` {`${sourceChannels}${CHANNEL_SEPARATOR}${t(sourceNameKey, { channel: sourceChannels })}`} `` | PASS |
| A05 | Behaviour 2 | The value saved is the source's `stageObject`, so the form reopens on what was picked | gear-channel.core.ts:63-73; GearItemSheet.tsx:101 | `return STAGE_CHANNELS.find(({ source }) => source === stageObject)?.source ?? NO_CHANNEL_CHOICE;` / `channelChoice: findChannelChoice(draft.stageObject),` | PASS |
| A06 | Behaviour 2 | Each source has a name in French and English | gear-channel.core.ts:16-30; i18n/en.json, i18n/fr.json `gear.channelField.sources` | `['lead-voice-mic', 'gear.channelField.sources.leadVoiceMic'],` ... 13 entries, matching the 13 sources of `STAGE_CABLES` with a channel (stage-wiring.core.ts:40-53); `"leadVoiceMic": "Lead vocal mic"` / `"leadVoiceMic": "Micro voix lead"` | PASS |
| A07 | Behaviour 3 | A channel another item of the concert holds is not offered; the edited item's own stays offered | gear-channel.core.ts:89-91; SessionGearPage.tsx:161 | `const held = new Set(items.map((item) => item.stageObject));` `.filter(({ source }) => source === ownStageObject \|\| !held.has(source))` / `channels={listChannelChoices(checklist.items, editedItem?.stageObject ?? null)}` | PASS |
| A08 | Behaviour 4 | Saving a new item with a channel creates it with that `stageObject` | SessionGearPage.tsx:95-98; GearItemSheet.tsx:111 | `createItem.mutateAsync({` `...written,` `stageObject: draft.stageObject,` / `stageObject: readChannelChoice(value.channelChoice, draft.stageObject),` | PASS |
| A09 | Behaviour 4 | The new item shows on the Channels tab | gear-stage.core.ts:260-264 (unchanged) reading the optimistic insert at gear-items.queries.ts onMutate | `listItemsOf(items, [source])` on `STAGE_CHANNELS`; `{ ...UNPLACED_GEAR, ...item, sessionId, position: nextPosition(items) }` carries `stageObject` | PASS |
| A10 | Behaviour 5 | Edit opens on the current channel, or on No channel when `stageObject` is not a channel source | gear-channel.core.ts:63-65 | `findChannelChoice` falls back to `NO_CHANNEL_CHOICE` for `console`, `cable-3` or `null` | PASS |
| A11 | Behaviour 5 | Saving without touching the field leaves `stageObject` as it was | gear-channel.core.ts:71; :75-80; SessionGearPage.tsx:102 | `if (choice === findChannelChoice(previous)) return previous;` / `return previous === next ? {} : { stageObject: next };` / `...selectStageObjectChange(editedItem.stageObject, draft.stageObject),` | PASS |
| A12 | Behaviour 5 | Picking No channel on an item that had a channel clears `stageObject` | gear-channel.core.ts:71-72 | `findChannelChoice('kick-mic')` is `'kick-mic'` ≠ `'none'`, so `STAGE_CHANNELS.find(({ source }) => source === choice)?.source ?? null` returns `null` | PASS |
| A13 | Behaviour 6 | Every visible string exists in French and English | i18n/en.json, i18n/fr.json `gear.channelField` | `"label": "Channel"`, `"none": "No channel"` / `"label": "Piste"`, `"none": "Aucune piste"`, plus the 13 source names in both | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 8 changed `.ts`/`.tsx` files | no output, exit 0 | PASS |
| B02 | Typecheck | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B03 | No abbreviations / 1-letter locals | read in full | none found | PASS |
| B04 | Magic numbers and strings named | read in full | `NO_CHANNEL_CHOICE`, `CHANNEL_SEPARATOR`, `CHANNEL_SOURCE_NAME_KEY` named; the `id="gear-item-channel"` follows the sheet's existing `htmlFor="gear-item-label"` | PASS |
| B05 | Type assertions only `as const` / `as unknown`; no `any` | `grep -nP '\bany\b'`, `grep -nE '\bas [A-Za-z]'` on changed files | no `any`; only `as const` (tests and gear-items.queries.ts:10,13,14, pre-existing) | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read gear-channel.core.ts, GearItemSheet.tsx | `CHANNEL_SOURCE_NAME_KEY.get(source) ?? CHANNEL_LABEL_KEY[kind]` (Record keyed by the `ChannelKind` union), `.find(...)?.source ?? ...` | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B08 | `*.utils.ts` have a sibling test | scan of every `*.utils.ts` under apps/pragma | 65 files, 0 missing | PASS |
| B09 | Standards checklist (01-naming): "a `find…` returns `null` rather than a sentinel" | read in full | `export function findChannelChoice(stageObject: StageObject \| null): string {` `return STAGE_CHANNELS.find(...)?.source ?? NO_CHANNEL_CHOICE;` at apps/pragma/site/src/routes/sessions/gear-channel.core.ts:63-65 returns the sentinel `'none'` for an absent source. `findChannelChoice('console')` → `'none'`, not `null`. Its job is picking the field's value, which the verb table calls `select…`. Introduced: this branch; Fix size: one file plus 2 call sites (GearItemSheet.tsx:101, gear-channel.core.ts:71) | FAIL (non-blocking) |
| B10 | Standards checklist (01-naming): `build…`/`project…`/`select…` return what the verb says | read in full | `selectChannelSourceNameKey` returns one key a rule chose (gear-channel.core.ts:33-35); `selectStageObjectChange` returns the change the rule chose (:75-80); `listChannelChoices` filters held sources, which the table calls `select…`, but it also enumerates every source and the file already names it a view projection (`// @FollowsBlueprint core-view-projection`), so it is left as is | PASS |
| B11 | Standards checklist (01-naming): comments say what code cannot | read in full | no comment added beyond `@FollowsBlueprint` markers | PASS |
| B12 | Standards checklist (01-naming): file name says what it holds | read in full | `gear-channel.core.ts` holds the gear sheet's channel choice rules | PASS |
| B13 | Standards checklist (01-naming): VOCABULARY.md / INVARIANTS.md still true | no VOCABULARY.md or INVARIANTS.md in the diff; `apps/pragma/VOCABULARY.md` *Gear item* "A gear item may stand for one **stage object**" still holds | see Notes on the term "channel" | PASS |
| B14 | Standards checklist (02): `.core.ts` vs `.utils.ts` | read in full | "channel" is a word the band uses (spec, Channels tab), so `.core.ts` fits | PASS |
| B15 | Standards checklist (02): a site rule does not restate one the API enforces | `grep stageObject apps/pragma/api/src/gear-items/*.ts` | the API enforces no one-item-per-channel rule; `gear-items.schema.ts:30` `stageObject: z.enum(STAGE_OBJECTS).nullable()` is only reused, not restated | PASS |
| B16 | Standards checklist (03): derived types are derived | read in full | `readonly stageObject: GearItemRecord['stageObject'];` (gear-items.queries.ts:29), `StageObject` from `@domain/stage-plot.core` | PASS |
| B17 | Standards checklist (05): route composes organisms, owns no layout primitive; no explaining hint text | read SessionGearPage.tsx in full | only data wiring added (`toDraft`, `saveDraft`, `channels=` prop); the field has a label and no hint | PASS |
| B18 | Standards checklist (05): no boolean prop family | read GearItemSheet props | one new prop `channels: readonly ChannelChoice[]` | PASS |
| B19 | Standards checklist (06): form goes through `useForm` | GearItemSheet.tsx:97-101, 216 | `channelChoice: findChannelChoice(draft.stageObject),` in `defaultValues`; `<form.Field name="channelChoice">` | PASS |
| B20 | Standards checklist (06): mutation reconciles from the response | gear-items.queries.ts (unchanged paths) | create settles with `settleTemporaryEntity(items, variables.id, data.item)`, update with `replaceChangedFields(item, data.item, change)` that now includes `stageObject` | PASS |
| B21 | Standards checklist (09): a key's dotted path names the screen and the element | en.json / fr.json | `gear.channelField.label`, `gear.channelField.none`, `gear.channelField.sources.<source>` | PASS |
| B22 | Standards checklist (10): test names state behaviour and condition | read the 3 changed test files | e.g. `'opens an item off the patch on no channel, and keeps its place when left alone'`, `'keeps the edited item its own channel when another item shares its source'` | PASS |
| B23 | Repeated constant | read in full | `const CHANNEL_SEPARATOR = ' · ';` is now declared three times: GearItemSheet.tsx:63, gear-channel.core.ts:14 (both new) and gear-stage.core.ts:221 (pre-existing). Changing the separator on the Channels tab (`formatChannelLine`) leaves the sheet's options on the old one. No standards bullet covers it. Introduced: this branch; Fix size: 3 call sites | FAIL (non-blocking) |
| B24 | Blueprint markers | `.claude/skills/blueprint/blueprint-index.md` | `core-label-key`, `core-view-projection`, `core-decision`, `organism-form-sharing-the-domain-rule` all exist in the index, and each marked function has the shape its blueprint describes | PASS |

Standards bullets with nothing to check in this diff: 00 (hotspots, temporal coupling, inputs to choose the next pattern), 03 Zod on untrusted input (no new input boundary), 04 and 11 (no backend file), 05 at 375 px and the fold (routed to /visual-validation), 05 pointerdown, 07 effect reasons (no effect), 08 (no `dvh`, no variant set, no visual effect), 12 disable comments (none added), 14 pre-commit checks (none added).

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed a3004de980e35e4e195af70f736b8eba23430246 --coverage --reporter=verbose` | 0. 86 files, 570 tests passed, coverage thresholds met. Ran the feature's own `site/src/routes/sessions/gear-channel.core.test.ts` (19 tests), `site/src/components/organisms/GearItemSheet.test.tsx`, `site/src/routes/sessions/SessionGearPage.test.tsx`, `site/src/lib/queries/gear-items.queries.test.tsx`, and `site/src/i18n/i18n-parity.core.test.ts` | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh a3004de980e35e4e195af70f736b8eba23430246 apps/pragma` | 0. `gear-channel.core.ts` 52 killed, 0 survived, 0 no coverage, score 100.00 | PASS |
| C04 | @borso-app/pragma | `*.utils.ts` sibling tests | 65 of 65 have one (B08) | PASS |

No lockfile or catalog change, so no unfiltered core run was needed.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: the add form has a Channel field after the holder choice | `it('asks for the channel after the holder, with no channel then one per source')` at apps/pragma/site/src/components/organisms/GearItemSheet.test.tsx:100. Asserts `expect(holder.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();` | PASS |
| D02 | B1: the edit form has the Channel field | `it('opens an item on its channel, and keeps it when the field is left alone')` at GearItemSheet.test.tsx:139 renders with `initial` set and asserts `expect(readChannelField().value).toBe('keyboard');`; page-level `it('offers no channel another item holds, and keeps the edited item its own')` at SessionGearPage.test.tsx:420 opens the Edit sheet and reads `readChannelField(micSheet)` | PASS |
| D03 | B2: No channel first, then one option per source, in the order of its first channel | GearItemSheet.test.tsx:100, `expect(options).toHaveLength(EVERY_SOURCE.length + 1);` and `expect(options.slice(0, 4)).toEqual(['No channel', '1 · Guitar amp mic', ...])`; `it('offers one choice per source in patch order, with its channels and its name')` at gear-channel.core.test.ts:37, `expect(choices.map((choice) => choice.channels)).toEqual(EVERY_SOURCE_CHANNELS);` | PASS |
| D04 | B2: each option written `<channels> · <name>`, two channels joined (`A1 · A2 · Keyboard`) | GearItemSheet.test.tsx:100, `expect(options).toContain('A1 · A2 · Keyboard');`; gear-channel.core.test.ts:37, `channels: 'A1 · A2',` in `expect(choices[9]).toEqual({...})` | PASS |
| D05 | B2: the form reopens on what the band picked | GearItemSheet.test.tsx:139, `expect(readChannelField().value).toBe('keyboard');`; SessionGearPage.test.tsx:430, `expect(readChannelField(micSheet).value).toBe('lead-voice-mic');` | PASS |
| D06 | B2: each source has a name in French and English | `it('names every channel source')` at gear-channel.core.test.ts:87, `expect(named.every((key) => key.startsWith('gear.channelField.sources.'))).toBe(true);`; `it('the shipped catalogs are in parity')` at apps/pragma/site/src/i18n/i18n-parity.core.test.ts:134, `expect(diff).toEqual({ missingInEn: [], missingInFr: [] });`; `ParseKeys` typing fails the typecheck on a key absent from en.json | PASS |
| D07 | B3: a channel another item of the concert holds is not offered | `it('hides a channel another item already holds')` at gear-channel.core.test.ts:52, `expect(listOfferedChannels(leadMic, null)).not.toContain('3');`; SessionGearPage.test.tsx:424 (Console sheet, MIC holds lead-voice-mic), `expect(listOfferedChannels(consoleSheet)).not.toContain('3 · Lead vocal mic');` | PASS |
| D08 | B3: the edited item's own channel stays offered | `it('keeps the edited item its own channel')` at gear-channel.core.test.ts:68, `expect(listOfferedChannels([mic], mic.stageObject)).toEqual(EVERY_SOURCE_CHANNELS);`; SessionGearPage.test.tsx:429, `expect(listChannelOptions(micSheet)).toContain('3 · Lead vocal mic');` | PASS |
| D09 | B4: saving a new item with a channel creates it with that `stageObject` | `it('adds an item on a channel, which then shows on the Channels tab')` at SessionGearPage.test.tsx:265, `expect(writes[0]).toMatchObject({ method: 'POST', body: { label: 'SM58', stageObject: 'lead-voice-mic' } });`; GearItemSheet.test.tsx:130, `expect(saved[0]?.stageObject).toBe('lead-voice-mic');` | PASS |
| D10 | B4: it then shows on the Channels tab | SessionGearPage.test.tsx:278-279, `fireEvent.click(await screen.findByRole('tab', { name: 'Channels' }));` `expect(screen.getByRole('button', { name: /SM58/ })).toBeTruthy();` (the tab exists only once an item stands for a stage object) | PASS |
| D11 | B5: editing opens on the current channel | GearItemSheet.test.tsx:139, `expect(readChannelField().value).toBe('keyboard');` | PASS |
| D12 | B5: or on No channel when `stageObject` is not a channel source | `it('opens an item off the patch on no channel, and keeps its place when left alone')` at GearItemSheet.test.tsx:145, `expect(readChannelField().value).toBe('none');` with `stageObject: 'console'`; gear-channel.core.test.ts:105, `expect(findChannelChoice('cable-3')).toBe(NO_CHANNEL_CHOICE);` | PASS |
| D13 | B5: saving without touching the field leaves `stageObject` as it was (console or cable keeps its place) | `it('saves an item off the patch without moving it when the channel is left alone')` at SessionGearPage.test.tsx:433, `expect(writes[0]?.body).toStrictEqual({ label: 'Console', status: 'asked_of_venue', memberId: null });`; GearItemSheet.test.tsx:145, `expect((await saveEdited(saved))?.stageObject).toBe('console');`; gear-channel.core.test.ts:122, `expect(readChannelChoice(NO_CHANNEL_CHOICE, 'cable-3')).toBe('cable-3');` | PASS |
| D14 | B5: picking No channel on an item that had a channel clears `stageObject` | `it('clears the place of an item taken off its channel')` at SessionGearPage.test.tsx:447, `expect(writes[0]?.body).toMatchObject({ stageObject: null });`; GearItemSheet.test.tsx:151, `expect((await saveEdited(saved))?.stageObject).toBeNull();` | PASS |
| D15 | B6: every visible string exists in French and English | i18n-parity.core.test.ts:134, `expect(diff).toEqual({ missingInEn: [], missingInFr: [] });` (ran in C01) | PASS |
| D16 | B4: a tap on the new Channels row flies the camera to that source | routed to /visual-validation | routed to /visual-validation |
| D17 | B6: the sheet works at 375 px wide | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Server write paths | Does the diff add or change one? | `git diff a3004de9...HEAD --stat -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The existing `PUT` path only gains a field it already accepted: `if (input.stageObject !== undefined) out.stageObject = input.stageObject;` at apps/pragma/api/src/gear-items/gear-items.service.ts:85 | PASS |
| E02 | Client `createItem` / `updateItem` with `stageObject` (SessionGearPage.tsx:95-103) | Check-then-write | The "held" filter (gear-channel.core.ts:89-91) is read from the cached checklist. The spec states it as a rule on what the field offers ("is not offered"), not on what the concert may store, and its *Data* section rules out any API or schema change, so no write-time rule is claimed. Two members picking channel 3 at once is raised in Notes as a question | PASS |
| E03 | Per-process state | Module-level mutable state | `grep -nE '^(let\|const) [a-zA-Z_]+ = new (Map\|Set)\|^let '` on the changed source files prints nothing. `CHANNEL_SOURCE_NAME_KEY` is a `ReadonlyMap` constant built from literals (gear-channel.core.ts:16) | PASS |
| E04 | Concurrent proof | A rule held by a key needs a concurrent back-e2e test | No rule held by a key is added | PASS |

## Blocking findings

- none

## Non-blocking findings

- B09 — `findChannelChoice` returns the `'none'` sentinel instead of `null`, which breaks the `find…` row of the verb table. Renaming it `selectChannelChoice` fixes it.
- B23 — `CHANNEL_SEPARATOR` (`' · '`) is now declared in three files, so the sheet's options and the Channels tab can drift apart.

## Notes

- Two members open the add sheet at once and both pick `3 · Lead vocal mic`. Both creates succeed, so two items stand on `lead-voice-mic`. `listChannelRows` (gear-stage.core.ts:260-264) then shows only the first one on the Channels tab. The spec's wording ("not offered") holds, and its *Data* section rules out an API change. Should one item per channel be a rule the concert stores, held by a key, or does the offer rule stay enough for one band editing its own patch?
- The spec and the code use "channel" and "channel source" as domain terms. `apps/pragma/VOCABULARY.md` has no entry for either (`grep -n -i "^## .*channel"` finds none). Should the term be added beside *Stage object*?
- The option text is built inline in GearItemSheet.tsx:228 rather than in the `.core.ts`, so the `<channels> · <name>` format is only proven through the component test. Should that formatting move next to `formatChannelLine` in gear-stage.core.ts?

## Verdict: PASS
