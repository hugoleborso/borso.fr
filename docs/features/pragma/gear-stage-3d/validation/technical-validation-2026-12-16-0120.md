# Technical validation — A concert's gear on a clickable 3D stage

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: `claude/pragma-gear-stage-3d-4accba`, read from the validator's worktree branch `worktree-agent-ad334ed0963c2875d`
- Base: ca13faba8532d89b982aa5c339f079503437b480
- Run at: 2026-12-16T02:28:11+01:00
- Round: 1
- Reviewed: cf99b44412e51640da121f04f39589896f576142
- Touched workspaces: `@borso-app/pragma`

The worktree was handed over on the base commit, with an empty diff and no spec file. `cf99b4441` is the only commit in any ref that holds the spec, so the worktree was fast-forwarded to it before the review.

6 use cases routed to `/visual-validation`; out of scope for this report. They are the rows marked so in category D.

Paths are relative to `apps/pragma/`. *Probe* means the validator changed the code or added a test, ran it, and restored the file.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data | Five nullable columns on `gear_item` | `api/src/database/migrations/0036_gear_item_stage.sql`, `api/src/gear-items/gear-items.schema.ts:16-20` | `ALTER TABLE "gear_item" ADD COLUMN IF NOT EXISTS "is_installed" boolean;` and the same for the four `text` columns | PASS |
| A02 | Data | A null `isInstalled` reads as false | `api/src/gear-items/gear-items.repository.ts` `toGearItemRow` | `isInstalled: row.isInstalled ?? false` | PASS |
| A03 | Data | `STAGE_OBJECTS` is the list of object names in the scene file | `domain/stage-plot.core.ts:7` | Held by `site/src/lib/stage-wiring.core.test.ts:16`, `draw every stage object the domain names, once` | PASS |
| A04 | 1 | `POST` and `PUT` accept the five fields, with defaults on create only | `gear-items.schema.ts` `gearItemFieldShape`, `gearItemUpdateSchema` | `z.object(gearItemFieldShape).strict().partial()`; `isInstalled: gearItemFieldShape.isInstalled.default(false)` | PASS |
| A05 | 2 | Holder and *installed* are separate writes | `site/src/components/organisms/GearStageBoard.tsx:116-117` | `onChange({ id: item.id, ...holding })` / `onChange({ id: item.id, isInstalled })` | PASS |
| A06 | 3 | A change shows for another account after a reload | `gear-items.repository.ts` `listGearItemsOfSessionWithin`, `domain/stale-scope.core.ts:11` | `.where(eq(gearItemTable.sessionId, sessionId))`, with no member filter. `'gear-items'` is an announced root, which marks the persisted list stale | PASS |
| A07 | 4 | A copy keeps label, holding and model, and drops the rest | `gear-items.service.ts` `copyGearItems` | `...UNPLACED_GEAR,` then `model: item.model,` | PASS |
| A08 | 5 | `save_gear_item` sets `installed` | `gear-items-tools.controller.ts:25-34` | `addGearItemFromTool(sessionId, fields.label, holding, installed)`; `buildGearToolUpdate(label, holding, installed)` | PASS |
| A09 | 6 | One staged item shows the stage and two tabs, none keeps the sections | `site/src/routes/sessions/SessionGearPage.tsx:72,116` | `const isStaged = isStagedGear(checklist.items);` `{isStaged ? (<GearStageBoard` | PASS |
| A10 | 7 | three.js loads only when a stage opens | `site/src/lib/stage-bridge.adapter.ts:22` | `await import('./stage-scene.adapter')`. In a production build, `WebGLRenderer` is in `stage-scene.adapter-*.js` and absent from the entry chunk | PASS |
| A11 | 8 | One tile per holder; a tile filters and lights; a second tap clears | `gear-stage.core.ts:70-74,153-165`, `HolderTileGroup.tsx:38` | `onPick(isPicked ? null : tile.holderKey)`; `filtered: held.flatMap(...)` | PASS |
| A12 | 9 | *Hide installed* removes installed rows | `gear-stage.core.ts:88` | `.filter((item) => !(isInstalledHidden && item.isInstalled))` | PASS |
| A13 | 10 | "Each row carries the label, its channel and model" | `gear-stage.core.ts:273-277` | `isCableItem(item.stageObject) ? '' : formatChannels(item.stageObject)`. Failing case: the item on `cable-3` with model `XLR cable` → its row reads `XLR cable`, where the spec asks for its channel too. `listStageChannels('cable-3')` gives `['3']`, and the card shows that chip. The test at `gear-stage.core.test.ts:252` pins the omission, which the spec does not name | FAIL (blocking) |
| A14 | 10 | Both fields save at once | `StageGearRow.tsx:47-58` | `onChange={onHoldingChange}` / `onChange={onInstalledChange}`, each reaching `updateItem.mutate` | PASS |
| A15 | 11 | A row or an object opens the card and the camera flies | `GearStageBoard.tsx:59-66`, `stage-scene.adapter.ts:130-137` | `onPick: select`; `if (sight !== null) stageCamera.flyTo(sight);` | PASS |
| A16 | 12 | The card carries the two fields, placement, length, note, links and *Edit* | `StageItemCard.tsx:86-138` | `<Detail label={t('gear.stage.length')} text={lengthText} />`, `onClick={props.onEdit}` | PASS |
| A17 | 13 | A fixed object's card has no holder and no checkbox | `StageItemCard.tsx:60,86` | `{isFixed ? null : (` around both controls | PASS |
| A18 | 13 | Fixed objects "count nowhere" | `gear-items.service.ts` `copyGearItems`, `findCopySource` | Failing case, by probe: concert A holds `{label: 'Prise', stageObject: 'left-wall-socket'}`; `POST /api/gear-items/B/copy` from A → B lists `Prise` with `stageObject: null, status: 'to_find'`. It is now ordinary gear: it counts under *To find*, takes a holder and a checkbox. The *Reuse … · n* button counts it too, through `countGearItemsPerSession`. Behaviour 4 drops the stage object and does not say what becomes of a fixed one, so the fix is either to skip fixed objects in the copy or to state the exception in the spec | FAIL (blocking) |
| A19 | 14 | An item with no stage object opens its card without moving the camera | `stage-scene.adapter.ts:132-134` | `model.findSight(String(visited), …)` answers null for no object, so `flyTo` is not called | PASS |
| A20 | 15 | Channels lists inputs and outputs with their source, each opening its card | `stage-wiring.core.ts:133-139`, `StageChannelList.tsx:29` | `const source = from === CONSOLE ? to : from;` | PASS |
| A21 | 16 | Seven views fly the camera | `stage-geometry.core.ts:24-32`, `ConcertStage.tsx:119-120` | `onPress={() => bridge.fly(view)}` | PASS |
| A22 | 17 | Drag, zoom, arrows and Shift; the arrows stay with a field, a tab or a dialog | `stage-camera.adapter.ts:17-18,41,85-109` | `'input, select, textarea, [role="tab"], [role="radio"], [role="dialog"], [role="menu"]'` | PASS |
| A23 | 18 | Three toggles | `gear-stage.core.ts:124`, `stage-interaction.core.ts:105-109` | `['cables', 'names', 'musicians']` | PASS |
| A24 | 19 | Selection lights its cables, the gaffer its taped ones, the console all of its own | `stage-wiring.core.ts:92-100` | `stageObject === CABLE_TAPE ? STAGE_CABLES.filter((taped) => taped.isTaped) : listCablesPluggedInto(stageObject)` | PASS |
| A25 | 20 | No 3D shows a sentence, and the list works | `stage-bridge.adapter.ts:42-45`, `ConcertStage.tsx:87-94` | `if (!isDetached) events.onFailure();` | PASS |
| A26 | 21, 22, 23 | Three layouts | `GearStageBoard.tsx:138-151`, `tokens.css:27-33`, `BottomTabBar.tsx:25` | `sticky top-(--page-header-height,0px) … stage-landscape:h-svh`; `stage-landscape:hidden` on the header and the tab bar | PASS (classes present; rendering is in D) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts/.tsx files>` | exit 0, nothing printed | PASS |
| B02 | Dead code | `pnpm exec knip` | exit 0 | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Names carry intent | read in full | no abbreviation, no one-letter local | PASS |
| B05 | Magic values are named | read in full | `FLIGHT_MILLISECONDS`, `CABLE_SIGHT`, `FRAME_MARGIN`, `ORBIT` | PASS |
| B06 | Assertions limited to `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on changed sources | one match, the words "as the same" in an existing Stryker comment; no code | PASS |
| B07 | `noUncheckedIndexedAccess` honoured | read in full | `boxes[index] ?? null`; `listItemsOf(items, [CONSOLE])[0]?.note ?? null` | PASS |
| B08 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found; the scene mounts through a ref callback that returns its cleanup | PASS |
| B09 | Blueprint marker matches the file | `GearStageBoard.tsx:49` against `RequireSession.tsx:78` | `// @FollowsBlueprint organism-query-owning`, on a component that calls no query hook and takes `items` as a prop. `organism-presentational` describes it. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B10 | Standards 01: a `VOCABULARY.md` definition is still true | read in full | `VOCABULARY.md`, *Stage object*: "so nobody holds or installs it". The fixed card's *Edit* button (`StageItemCard.tsx:136`) opens `GearItemSheet`, which offers every holder and saves the choice. Case: open the card of `left-wall-socket`, *Edit*, pick a member, save → the socket is held by that member. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B11 | Standards 01: each test named under a rule asserts it | `api/src/gear-items/INVARIANTS.md`, the two new rules | `gear-items.controller.test.ts:191` asserts `{ status: 'have', memberId, isInstalled: true }`; `:217` asserts the model kept and the rest null | PASS |
| B12 | Standards 04: repository returns rows; multi-table write in one service-owned transaction | read in full | `runInOneGearItemTransaction` wraps create, patch and copy | PASS |
| B13 | Standards 05: a control taking a drag writes nothing on `pointerdown` | `stage-scene.adapter.ts:108-117` | `pointerdown` records a point; the pick is on `pointerup`, after `isTap` | PASS |
| B14 | Standards 06: a mutation reconciles from the response | `gear-items.queries.ts:147-152` | Probe: on one row, pick a holder then tick *installed* before the first answer → the first response, `isInstalled: false`, replaces the whole row and unticks the box until the second response. The stored value is right. Introduced: pre-existing in the mutation, first visible with two fields on one row; Fix size: one file | FAIL (non-blocking) |
| B15 | A failed write says so | `SessionGearPage.tsx:82-85` | Probe: change the holder of *Mic*, then tick *Amp* while the first write is pending; the first answers 500 → *Mic* rolls back and no alert shows. `onError` passed to `mutate` runs only for the latest call. Introduced: pre-existing pattern, kept by this branch; Fix size: one file | FAIL (non-blocking) |
| B16 | Standards 08: `svh` in the flow; variants through a lookup | `GearStageBoard.tsx:140`, `ConcertStage.tsx:37` | `h-[42svh]`, `LABEL_TONE_CLASS` record | PASS |
| B17 | Standards 09: key paths name the screen and the element | `fr.json` and `en.json` `gear.stage.*` | parity test passes | PASS |
| B18 | Other `reviewer` bullets | read in full | nothing found | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed ca13faba8532d89b982aa5c339f079503437b480 --coverage --reporter=verbose` | 0; 142 files, 1138 tests, 100% coverage; `SessionGearPage.test.tsx`, `gear-stage.core.test.ts` and every `stage-*.test.ts` ran | PASS |
| C02 | @borso-app/pragma | `vitest run --project back-e2e --project back-e2e-assistants --changed <base> --reporter=verbose`, with `DATABASE_URL` on a throwaway `postgres:17-alpine` container | 0; 55 files, 588 tests; `gear-items.controller.test.ts` and `gear-items-tools.controller.test.ts` ran | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh ca13faba8532d89b982aa5c339f079503437b480 apps/pragma` | 0; 834 mutants, 0 survived | PASS |
| C04 | @borso-app/pragma | `pnpm exec vite build` to a scratch folder | 0 | PASS |
| C05 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

`pnpm run test:e2e` itself exits 1 on this machine, because `scripts/local-postgres.sh` needs `/usr/lib/postgresql/16/bin/initdb`. C02 ran the same two projects on Postgres 17, where the script would boot 16. The lockfile only adds `three` and `@types/three` to pragma, whose changed importers C01 ran. The full core project was not run.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: `POST` accepts the fields | `keeps where an item stands on the stage, and starts it not installed`, `gear-items.controller.test.ts:172`: `{ label: 'Micro', isInstalled: false, ...stage }` | PASS |
| D02 | 1: `PUT` accepts the fields | (none for four of them.) Probe: the four lines of `valuesFromUpdate` that copy `stageObject`, `model`, `placement` and `note` were deleted, and every existing gear-items core and back-e2e test passed. With them gone, `PUT {model: 'X', isInstalled: true}` answers 200 and drops the model. Only `isInstalled` is written through `PUT` in a test | FAIL (blocking) |
| D03 | 1: created without them, not installed and off the stage | same test, `:172`: `{ label: 'Sono', isInstalled: false, stageObject: null, model: null }` | PASS |
| D04 | 1: a patch changes only what it names | `fills in no default, so a patch changes only what it names`, `gear-items.schema.test.ts:78` | PASS |
| D05 | 2: two members each keep their change | `keeps both changes when one member takes an item and another installs it`, `gear-items.controller.test.ts:191`: `{ status: 'have', memberId, isInstalled: true }` | PASS |
| D06 | 3: shown to another account after a reload | **structural:** the read filters on the session alone, `.where(eq(gearItemTable.sessionId, sessionId))` in `gear-items.repository.ts` | PASS |
| D07 | 4: what a copy keeps and drops | `copies the model of an item, and neither its place…`, `gear-items.controller.test.ts:217`; label and holding in the existing `copies labels, statuses and holders…` | PASS |
| D08 | 5: the tool sets `installed` on an item | `adds, changes, reads and deletes gear items by name`, `gear-items-tools.controller.test.ts:35`: `{ label: 'Multiprise', holder: 'Léa', installed: true }` | PASS |
| D09 | 5: the tool sets `installed` while adding | (none found.) No test passes `installed` without `item`. The code is right (A08) | FAIL (non-blocking) |
| D10 | 6: stage and two tabs, or the sections | `needs one item on the stage`, `gear-stage.core.test.ts:64`; `lists the gear in sections…` and `lists the channels of the console…`, `SessionGearPage.test.tsx:371` | PASS |
| D11 | 7: three.js loads only with a stage | **structural:** `await import('./stage-scene.adapter')`, `stage-bridge.adapter.ts:22`; checked on the built chunks | PASS |
| D12 | 8: tiles with installed over total | `counts what is installed per holder…`, `SessionGearPage.test.tsx:295`: `'Punk Paradise: 1 installed out of 1'`; bar at `gear-stage.core.test.ts:77` | PASS |
| D13 | 8: a tile filters, a second tap clears | `filters by holder and hides what is installed`, `SessionGearPage.test.tsx:307` | PASS |
| D14 | 8: a tile lights the holder's objects | `gathers what a holder has on the stage`, `gear-stage.core.test.ts:151`; `puts what the holder brings first`, `:216`: `['Item stand', 'picked', false]` | PASS |
| D15 | 9: hide installed | `SessionGearPage.test.tsx:307`: `getByText('Nothing to show.')` | PASS |
| D16 | 10: label, channel and model | `joins the channel and the model`, `gear-stage.core.test.ts:250`: `'3 · Dynamic mic'`. The cable case is A13 | PASS |
| D17 | 10: both save | `writes who has an item and whether it is installed, each on its own`, `SessionGearPage.test.tsx:319` | PASS |
| D18 | 11: a row opens the card | `opens the card of an item, walks to what it is connected to…`, `SessionGearPage.test.tsx:338` | PASS |
| D19 | 11: the camera flies, and a tap on an object picks it | `picks the object in the middle of the view it flew to`, `stage-scene.adapter.test.ts:135`: `toHaveBeenCalledExactlyOnceWith('guitar-amp')`; key to item at `gear-stage.core.test.ts:125` | PASS |
| D20 | 12: card content and links | `SessionGearPage.test.tsx:338`: `'Au centre'`, `'Tester le larsen'`, `/^About \d+ m, with no slack$/` | PASS |
| D21 | 12: the two fields and *Edit* | `writes from the card, and opens the edit sheet`, `SessionGearPage.test.tsx:353` | PASS |
| D22 | 13: a fixed object's card has no holder and no checkbox | (none found.) Probe: `const isFixed = false;` in `StageItemCard.tsx:60` shows both controls on a wall socket, and the 1234 core tests run on the routes, components and stage modules passed | FAIL (blocking) |
| D23 | 13: not counted on the stage page | `SessionGearPage.test.tsx:295`, with `LIGHTS` in the list and out of the venue's total | PASS |
| D24 | 13: not counted on the concert's gear card | (none found.) Probe: `ConcertGearCard.tsx:22` without `listBandGear` passed the same 1234 tests. The code is right | FAIL (non-blocking) |
| D25 | 14: an item off the stage stays listed | `lists everything in order`, `gear-stage.core.test.ts:93`, first row `SPARES` | PASS |
| D26 | 14: its card leaves the camera alone | `finds where to stand…`, `stage-model.adapter.test.ts:56`: `findSight('nothing', 1)` is null; `visits a new selection only`, `stage-interaction.core.test.ts:98` | PASS |
| D27 | 15: the channels and their source | `lists the inputs, the AUX inputs, then the outputs`, `stage-wiring.core.test.ts:124`; the tap at `SessionGearPage.test.tsx:371` | PASS |
| D28 | 16: seven views | `flies to a view`, `stage-scene.adapter.test.ts:151`; `offers every view once`, `stage-geometry.core.test.ts` | PASS |
| D29 | 17: dragging turns, wheel and pinch zoom | routed to /visual-validation | routed |
| D30 | 17: arrows walk, Shift faster | `walks while an arrow is held, faster with shift`, `stage-camera.adapter.test.ts:62` | PASS |
| D31 | 17: the arrows stay with a field or a tab | `leaves the arrows to a field`, `:86`; `leaves the arrows to a tab…`, `:103` | PASS |
| D32 | 17: the arrows stay with a dialog | (none found.) Probe: removing `[role="dialog"]` from `KEYBOARD_OWNERS` passed the same 1234 tests. The code is right | FAIL (non-blocking) |
| D33 | 18: three toggles | `hides each layer on its own`, `stage-interaction.core.test.ts:114`; names at `gear-stage.core.test.ts:209` | PASS |
| D34 | 19: an item lights its cables and dims the others | `lights the cables asked for and dims the others`, `stage-model.adapter.test.ts:78`: `{ opacity: 0.12 }` | PASS |
| D35 | 19: the gaffer | `lights the cables the tape holds down`, `stage-wiring.core.test.ts:63` | PASS |
| D36 | 19: the console lights every cable plugged into it | (none found.) `gear-stage.core.test.ts:166` selects the console and asserts no `litCables`. The code is the path the keyboard test covers | FAIL (non-blocking) |
| D37 | 20: no 3D | `keeps the list when the device cannot draw the stage`, `SessionGearPage.test.tsx:380` | PASS |
| D38 | 11: the flight as seen on screen | routed to /visual-validation | routed |
| D39 | 8: the lit objects as seen on screen | routed to /visual-validation | routed |
| D40 | 21: 375 px, sticky stage | routed to /visual-validation | routed |
| D41 | 22: landscape phone | routed to /visual-validation | routed |
| D42 | 23: from 1024 px | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `patchGearItem` → `updateGearItemWithin` | Can two members undo each other? | One `UPDATE … SET <named columns> WHERE id AND session_id RETURNING`, with no earlier read of the row. Concurrent test at `gear-items.controller.test.ts:191`, asserting both 200s and the merged row. A DSQL conflict is retried by `retryingConflictAbortsOf` in `database/client.ts` | PASS |
| E02 | `createGearItem` → `insertGearItemOnceWithin` | Retry and double send | `.onConflictDoNothing()` on the primary key `id`; `lands two simultaneous creates with one id on one row`, `:261` | PASS |
| E03 | `createGearItem` position, `max + 1` | Two creates may share a position | No rule needs it unique. `LIST_ORDER` and `listStageRows` settle ties by label or id. Pre-existing | PASS |
| E04 | `copyGearItems` → `insertGearItemsWithin` | `existing.length > 0` is a check before a write | Held by the claim on the concert row, `didClaimConcertWithin`, an `UPDATE … RETURNING` both copies must take. `copies once when two copies into one empty concert run at the same time`, `:474` | PASS |
| E05 | Holder claimed while the member is deleted | Check-then-write | `didClaimMemberWithin`, an `UPDATE … RETURNING` in the same transaction; test at `:534` | PASS |
| E06 | `deleteGearItem`, `releaseGearOfDeletedMember`, `deleteGearOfDeletedSession` | Unchanged by the diff | Single conditional statements; test at `:579` | PASS |
| E07 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on `api/src/gear-items/*.ts` | none found. The `Map` and `let` of the stage adapters live inside one opened stage, in the browser | PASS |

## Blocking findings

- A13 — a cable's row omits its channel, which behaviour 10 asks for on each row.
- A18 — a copied wall socket or ceiling light becomes ordinary gear to find, with a holder and a checkbox, and is counted.
- D02 — no test writes `stageObject`, `model`, `placement` or `note` through `PUT`; deleting the code that does it passes every test.
- D22 — no test opens the card of a fixed object; showing it a holder and a checkbox passes every test.

## Non-blocking findings

- B09 — `GearStageBoard` is marked `organism-query-owning` and owns no query.
- B10 — *Edit* on a fixed object's card lets a member hold it, against the vocabulary.
- B14 — two quick changes on one row untick *installed* until the second answer.
- B15 — a failed write followed by another write rolls back with no message.
- D09 — no test adds an item through the tool with `installed`.
- D24 — no test holds the gear card's exclusion of fixed objects.
- D32 — no test holds the arrows staying with a dialog.
- D36 — no test asserts the cables the console lights.

## Notes

- Spec incomplete: picking or clearing a tile also flies the camera to *Audience* (`GearStageBoard.tsx:81`). Behaviour 8 does not say so.
- Spec incomplete: the **Channels** tab shows the console's note above the list. Behaviour 15 does not say so.
- Question: should tapping a wall socket open a card when no gear item names it? Today `findSelectedItem` answers null, so the tap closes any open card and shows the list.
- Question: are all of a holder's objects lit when their names collide? An object that is not a cable is lit only by its name, and `placeLabels` hides an unpinned name that overlaps another. Not probed; worth a look in `/visual-validation`.
- Question: should the assistant's `get_session` list the fixed objects? They come back with `holder: null`, like an item still to find.
- The ADR gives the scene file as 200 KB, 49 KB gzipped. Compacted it is 201,714 bytes. The tracked file is 355,631 bytes, 53,065 gzipped (measured).
- Friction not logged: `scripts/kaizen.sh log` refused from this worktree, because it writes to the main checkout, which is on `main`. The two lines were the worktree handed over on the base commit, and `test:e2e` failing on macOS for want of `initdb`.

## Verdict: FAIL
