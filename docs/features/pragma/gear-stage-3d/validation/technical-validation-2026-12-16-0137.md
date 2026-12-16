# Technical validation — A concert's gear on a clickable 3D stage

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: `claude/pragma-gear-stage-3d-4accba`, read from the validator's worktree branch `worktree-agent-abce9d00e311e1426`
- Base: ca13faba8532d89b982aa5c339f079503437b480
- Run at: 2026-12-16T02:43:30+01:00
- Round: 2
- Reviewed: fcdf66b48513d1a674d2be7b6d1ad51422932528
- Touched workspaces: `@borso-app/pragma`

This round reads `cf99b44412e51640da121f04f39589896f576142..fcdf66b48513d1a674d2be7b6d1ad51422932528` only, one commit. The fix carries no new scope beyond the spec sentences it amended, which are rows A01 to A05.

3 use cases routed to `/visual-validation`; out of scope for this report. They are the rows marked so in category D.

Paths are relative to `apps/pragma/`. *Probe* means the validator changed the code or added a test, ran it, and restored the file.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 4, amended | A fixed object of the venue is not copied and not counted | `api/src/gear-items/gear-items.service.ts:194`, `gear-items.repository.ts:83` | `listed.filter((item) => !isFixedStageObject(item.stageObject))`; `or(isNull(gearItemTable.stageObject), notInArray(gearItemTable.stageObject, [...FIXED_STAGE_OBJECTS]))` | PASS |
| A02 | 8, amended | A tile flies the camera back to *Audience* | `site/src/components/organisms/GearStageBoard.tsx:81` | `bridge.fly('audience');` | PASS |
| A03 | 10, amended | A cable's row leaves its channel out; the card shows it | `site/src/routes/sessions/gear-stage.core.ts:274`, `StageItemCard.tsx` | `isCableItem(item.stageObject) ? '' : formatChannels(item.stageObject)`; `channels.map((channel) => (<Chip key={channel} size="sm">` | PASS |
| A04 | 13, amended | A fixed object's card has no *Edit* | `StageItemCard.tsx:136` | `{isFixed ? null : (<Button icon="edit"` | PASS |
| A05 | 15, amended | The **Channels** tab shows the console's note first | `GearStageBoard.tsx` | `note={findConsoleNote(items)}` | PASS |
| A06 | 8 | A tile lights that holder's objects | `site/src/lib/stage-interaction.core.ts:141` | `const marked = selected === null ? (litObjects ?? []) : [selected];`, one halo per object in `stage-model.adapter.ts` | PASS |
| A07 | 17 | The arrows walk, and walk back to the audience's place on a narrow stage | `site/src/lib/stage-geometry.core.ts:150` | `front: 16`. Probe on the real `openStageCamera`, Up then Down for 2 s each: aspect 0.8 goes 12.11, 8.51, 12.11; aspects 0.6, 0.49 and 0.3 go 14.45, 10.85, 14.45, because `maxDistance: 15` keeps the camera inside the walk area | PASS |
| A08 | 10 | A saved change shows on the list | `site/src/lib/queries/gear-items.queries.ts:148-149` | `isMutating({ mutationKey: gearItemKeys.all }) > 1` drops a response whenever **any** gear write is pending, on any item. Failing case, by probe: tick *Micro voix*, *XLR 3*, then *Console* before the first answer. The first answers 500 and its rollback restores the list from before all three. The second answers 200, and its response is dropped because the third is pending. The third settles *Console* only. Result: *XLR 3* is stored as installed and the list shows it **not installed**. With the guard removed, the same probe shows it ticked. Nothing in the mutation refetches, and the default stale time is five minutes. Introduced: this fix; Fix size: one file | FAIL (blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A13, dismissed: a cable's row omits its channel | `fcdf66b48`, spec behaviour 10 amended. The code does what the spec now says, A03 | PASS |
| R02 | A13, the reason given: "the label carries it (\"XLR 3\")" | It holds for the page test's item, `gearItem(1, 'XLR 3', 'to_find')` on `cable-3` (`SessionGearPage.test.tsx:278`). `label` is free text that nothing ties to the channel, and the real list comes from a script outside this repository | UNVERIFIABLE |
| R03 | A18: a copied wall socket becomes gear to find | `fcdf66b48`, `gear-items.service.ts:194` and `gear-items.repository.ts:83`. Probe: without the filter, `copies what the band brings…` fails | PASS |
| R04 | D02: no test writes the stage fields through `PUT` | `fcdf66b48`, `gear-items.controller.test.ts:191`. Probe: deleting the line for `stageObject`, `model`, `placement` or `note`, one at a time, fails it each time | PASS |
| R05 | D22: no test opens a fixed object's card | `fcdf66b48`, `StageItemCard.test.tsx`. Probe: `const isFixed = false;` fails it | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts/.tsx files>` | exit 0, nothing printed | PASS |
| B02 | Dead code | `pnpm exec knip` | exit 0 | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Names carry intent | read the diff | `litObjects`, `listHaloedObjects`, `countBandGearPerSession`; no abbreviation, no one-letter local | PASS |
| B05 | Magic values are named | read the diff | the walk limit stays in `WALK_AREA` | PASS |
| B06 | Assertions limited to `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on changed files | only `expect.any(AbortSignal)` and words in test titles | PASS |
| B07 | `noUncheckedIndexedAccess` honoured | read the diff | `halos.get(node.name)?.visible === true` | PASS |
| B08 | `useEffect` is a smell | read the diff | none added | PASS |
| B09 | Standards 01: an `INVARIANTS.md` rule is true, and its test asserts it | `api/src/gear-items/INVARIANTS.md`, "never copied, and never counted as gear to copy" | `expect(copySource).toMatchObject({ sessionId: earlier, itemCount: 2 })`, then the two copied items | PASS |
| B10 | Other `reviewer` bullets | read the diff | nothing found | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed cf99b44412e51640da121f04f39589896f576142 --coverage --reporter=verbose` | 0; 17 files, 206 tests, 100% coverage; `SessionGearPage.test.tsx`, `StageItemCard.test.tsx` and `stage-geometry.core.test.ts` ran | PASS |
| C02 | @borso-app/pragma | `vitest run --project back-e2e --project back-e2e-assistants --changed cf99b44412e51640da121f04f39589896f576142 --reporter=verbose`, with `DATABASE_URL` on a throwaway `postgres:17-alpine` container | 0; 54 files, 587 tests; both `gear-items` controller files ran | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh cf99b44412e51640da121f04f39589896f576142 apps/pragma` | 0; 566 mutants killed, 0 survived | PASS |

`pnpm run test:e2e` itself was not used: `scripts/local-postgres.sh` needs `/usr/lib/postgresql/16/bin/initdb`, which this Mac lacks. C02 runs the same two projects on Postgres 17. The fix touches no `*.utils.ts`.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: a fixed object is neither copied nor counted | `copies what the band brings, and leaves the fixed objects of the venue behind`, `gear-items.controller.test.ts:217`: `itemCount: 2`, then `Micro` and `Sono` only | PASS |
| D02 | 8: a tile marks each object the holder brings | `marks every object a holder brings, without its cables`, `stage-interaction.core.test.ts`: `toEqual(['keyboard', 'console'])`; `frames each object a holder brings`, `stage-model.adapter.test.ts:123`: `toHaveLength(2)` | PASS |
| D03 | 8: the marks as seen on screen | routed to /visual-validation | routed |
| D04 | 8: the flight back to *Audience* | routed to /visual-validation | routed |
| D05 | 10: a cable's row leaves its channel out | `joins the channel and the model`, `gear-stage.core.test.ts`: `expect(formatItemDetail(CABLE)).toBe('XLR cable')` | PASS |
| D06 | 13: no holder, no checkbox, no *Edit* | `gives a fixed object of the venue nothing to hold, install or edit`, `StageItemCard.test.tsx`: `queryByRole('button', { name: 'Edit' })).toBeNull()` | PASS |
| D07 | 13: not counted on the concert's gear card | `sums the gear up on the details…`, `SessionDetailPage.test.tsx:174`: `getByText('1 venue')`. Probe: without `listBandGear`, it fails | PASS |
| D08 | 15: the console's note | `SessionGearPage.test.tsx:379`: `getByText('La piste 5 est HS')` | PASS |
| D09 | 17: walking back | `walks back to where the audience stands, however narrow the stage`, `stage-geometry.core.test.ts:169`: `expect(back.eye.z).toBeCloseTo(start.eye.z)`, at aspect 0.8. Narrower stages are the A07 probe | PASS |
| D10 | 17: the arrows stay with a dialog | `leaves the arrows to a control inside a dialog`, `stage-camera.adapter.test.ts:113`: `expect(requestRender).not.toHaveBeenCalled()` | PASS |
| D11 | 19: the console lights its cables | `gear-stage.core.test.ts:176`: `arrayContaining(['cable-1', 'cable-3', 'cable-a1', 'cable-m2'])` | PASS |
| D12 | The lights stay drawn from above while selected | `keeps the lights drawn from above while they are selected`, `stage-model.adapter.test.ts:128` | PASS |
| D13 | The same, as seen on screen | routed to /visual-validation | routed |
| D14 | 5: the tool sets `installed` while adding | `gear-items-tools.controller.test.ts:35`: `{ label: 'Ampli basse', holder: 'Hugo', installed: true }` | PASS |
| D15 | 10: a first answer does not undo a second change | `keeps a second change on screen while the first one answers`, `SessionGearPage.test.tsx:384`, does not hold it. Probe: with the `isLaterWritePending` guard deleted, all 19 tests of the file pass. The stub answers the second write at once, so the box is ticked again before `expect(isTicked()).toBe(true)` at `:401` reads it | FAIL (non-blocking) |
| D16 | A failed write says so when another followed it | `says a write failed even when another one followed it`, `SessionGearPage.test.tsx:404`. Probe: back on `mutate` with `onError`, it fails | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `copyGearItems` → `insertGearItemsWithin` (`gear-items.service.ts:191-194`) | Check-then-write | The fix only filters the rows read from the source. `existing.length > 0` stays held by `didClaimConcertWithin`, an `UPDATE … RETURNING` both copies must take; test `copies once when two copies into one empty concert run at the same time` ran in C02 | PASS |
| E02 | `countBandGearPerSession` | Does a write depend on it? | No. It feeds the *Reuse* offer, which the copy does not read | PASS |
| E03 | Per-process state | read the API diff | no module-level variable added | PASS |

## Blocking findings

- A08 — three quick changes with the first one refused leave the second, saved, change shown as not saved. The guard added for round-1 B14 causes it.

## Non-blocking findings

- D15 — the test written for the second-change fix passes with the fix deleted.

## Notes

- R02 is UNVERIFIABLE: whether each cable's label carries its channel depends on the list the operator loads from outside the repository. An item on `cable-3` labelled `Long cable` would show its channel on its card only.
- A08, where the fix may go: the guard needs to look at pending writes on the same item, not on every gear item, or the list needs one refetch once the last write settles after a failure. To hold D15, the second answer has to stay pending while the box is read.
- A08 was probed in jsdom through the real page and mutation hooks with a stubbed `fetch`. That it lasts up to five minutes is inferred from `DEFAULT_STALE_TIME_MS` and the absence of an invalidation, not measured.
- Round-1 B09, B10, B14 and B15 were non-blocking and not dismissed, so they get no row. Their fixes are in the diff; B14's is A08 and D15.

## Verdict: FAIL
