# Technical validation — Two organisers change one edition, and neither is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 78c46408ce18a48f908c3ff05b76be2d632ba076
- Run at: 2026-12-27T05:19:12Z
- Round: 1
- Reviewed: 601c79bab8517b6c27546ce69c396d079f1f518e
- Touched workspaces: `@borso-app/last-loop-lepin`, `@borso/shared`

This is a round 1 on the revision made since [`technical-validation-2026-12-27-0214.md`](./technical-validation-2026-12-27-0214.md), which passed with no finding and no dismissal. It covers behaviours 4, 4b, 6b, 7 (the new sentences), 9, 10 and 11, and the data shapes and decisions that go with them. The other rows of the spec stand in the four earlier reports and are left out here.

`main` was merged in twice above the base. The feature's files come from `git log --first-parent --no-merges`. The branch also changes `@borso-app/pragma`, under its own spec. This report reviews no pragma file. It reviews `packages/shared/persistence/database/seen-change.core.ts`, except `mergeSeenSet`, `listWrittenFields` and `refuseConflictingChange`, which no last-loop-lepin file imports.

0 use cases routed to /visual-validation; out of scope for this report. The screens were checked in jsdom, not in a browser.

Paths below are relative to `apps/last-loop-lepin/`, except those that start with `docs/` or `packages/`. Every probe was reverted, and `git status --short` was empty after the last one.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 11, last sentence, and `api/src/edition/INVARIANTS.md` › Seen value | "Two people who ask for the same value are both accepted" | api/src/edition/edition-settings.service.ts:62-65 | `refuseUnseenChange(seen, changed, { ...existing, relayPriceCents: selectRelayPriceCents(existing) });` The stored side is the price a relay pays, the written side is the raw setting. Failing case, run over HTTP against Postgres: bib price 4000, relay price 9000. Two organisers both empty the relay price from pages opened before, each sending `{"relayPriceCents":null,"seen":{"relayPriceCents":9000}}`. The first gets 200. The second gets 409 `change-conflict`, where the spec accepts it, because the stored `null` is read as 4000. The form sends exactly this body (registration-settings-form.core.ts:163) | FAIL (blocking) |
| A02 | Behaviour 11, "the same field", and docs/standards/04-backend-architecture.md, "Both are kept where they touch different parts" | A change is refused only when its own field was changed meanwhile | api/src/edition/edition-settings.service.ts:62-65 | Same line as A01. Failing case, run over HTTP against Postgres: an edition with no price yet. One organiser sets the bib price, `{"priceCents":5000,"seen":{"priceCents":null}}`, and gets 200. Another sets the relay price from a page opened before, `{"relayPriceCents":10000,"seen":{"relayPriceCents":null}}`, and gets 409 on `relayPriceCents`. Nobody had set a relay price, so both should be kept | FAIL (blocking) |
| A03 | Behaviour 11 | The first change of a field of an edition is kept, the second refused whole | api/src/edition/edition.service.ts:268-272 | `refuseUnseenChange(input.seen, replaced, existing);` runs after `claimSetupEdition` and before the only write, `await updateEditionSetup(executor, slug, replaced);` | PASS |
| A04 | Behaviour 11 | The same for a runner's profile | api/src/auth/auth.service.ts:303-308 | `const stored = await findAccountProfileForUpdate(executor, accountId);` then `refuseUnseenChange(seen, change, stored);` | PASS |
| A05 | Behaviours 4 and 10 | The server keeps the fields a change does not name | edition.service.ts, `buildReplacedEdition`; edition-settings.core.ts, `applySettingsChange`; auth.repository.ts, `updateAccountProfile` | `displayName: input.displayName ?? existing.displayName`, `...existing, … ...sameShape`, `.set({ ...change, updatedAt: now })` | PASS |
| A06 | Behaviour 4b | The schedule is judged as it lands | edition.service.ts:269-271 | `if (!isEditionScheduleOrdered(replaced.startsAt, replaced.endsAt)) { throw new EditionScheduleInvertedError(` | PASS |
| A07 | Behaviour 6b | A saved payment is answered as saved when its runner is gone, and no bib is announced | api/src/registration/admin-registration.service.ts, `pushBibConfirmed` | `const bib = runner?.bib ?? null;` then `if (bib === null) return;` | PASS |
| A08 | Behaviour 7 | A lost session, a lost network and an unnamed failure each read their sentence, never the error's text | site/src/components/organisms/admin-errors.core.ts:52-57 | `return buildMessage('common.session-lost')`, `return buildMessage('common.no-connection')`, `return buildMessage('common.error')`. The key `common.error-detail` is gone from both catalogues | PASS |
| A09 | Behaviour 9 | Slug of 64 characters at most, `runner` for emoji, a counter for namesakes | domain/runner-slug.core.ts | `.slice(0, MAXIMUM_RUNNER_SLUG_LENGTH - counter.length)`, `slug.length < MINIMUM_RUNNER_SLUG_LENGTH ? FALLBACK_RUNNER_SLUG : slug` | PASS |
| A10 | Behaviour 10 | Each form sends only what its author changed, then shows what the server saved | site/src/lib/changed-fields.utils.ts, `pickChangedFields` and `reopenRecord` | `edited: { ...readValues(stored), ...pickChangedFields(settled, current) }`. Used by the edition, settings, profile, shotgun and team forms | PASS |
| A11 | Behaviour 11 | The sentence names each field with its label and stored value, cut after 120 characters | site/src/lib/stored-values.utils.ts; site/src/i18n/en.json | `value.slice(0, MAXIMUM_VALUE_LENGTH)`, `"Changed meanwhile. {{values}}. Submit again to replace it."` | PASS |
| A12 | Data shapes | Every field of the three bodies is optional, with an optional `seen` | edition.schema.ts, edition-settings.schema.ts, registration.schema.ts | `.extend({ seen: seenValuesSchema })` with `.partial()`, and `seen: seenValuesSchema,` inside the profile's `.partial()` object | PASS |
| A13 | Data shapes | `409 { "error": "change-conflict", "fields": [...] }` | api/src/helpers/observability/unhandled-error.middleware.ts | `return context.json(conflict, CONFLICT_STATUS);` | PASS |
| A14 | Data shapes | A request without `seen` is not compared | packages/shared/persistence/database/seen-change.core.ts, `listConflictingFields` | `return Object.entries(seen ?? {}).flatMap(` | PASS |
| A15 | Data shapes | `POST /api/admin/runners` ignores `slug` | api/src/runner/runner.schema.ts, `createRunnerInputSchema` | The object holds no `slug`, and Zod drops an unknown key | PASS |
| A16 | Decided after the go | A change of the bib price alone keeps what a relay team pays | edition-settings.core.ts, `applySettingsChange` | `sameShape.priceCents === undefined ? existing.relayPriceCents : selectRelayPriceCents(existing)` | PASS |
| A17 | Decided after the go | A refused change, or an end before the start, rereads the record | site/src/lib/queries/editions.ts, edition-settings.queries.ts, registration.queries.ts; change-conflict.utils.ts | `if (!isRefusedForOldValues(refusal)) throw refusal;` then the read. `isRefusedForOldValues` holds both refusals | PASS |
| A18 | Decided after the go | A refused profile asks for no place | ShotgunForm.tsx and TeamJoinForm.tsx | `if (answer.refusal !== null) throw answer.refusal;` comes before `requestSeat.mutateAsync` and `joinTeam.mutateAsync` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 06: "a pessimistic mutation writes what the response holds, then invalidates the affected key, because the read that follows can fail" | `editions.ts` read in full | `onSuccess: () => { void queryClient.invalidateQueries({ queryKey: editionKeys.all }); }` at site/src/lib/queries/editions.ts:91, in `useReplaceEdition`. It now holds `stored` and does not write it, where the settings and profile hooks do. Found by reading, not run: a new track is saved and the next read fails, so the line of the current track, read from the `edition` prop at EditionEditForm.tsx:181, keeps the old distance. Introduced: pre-existing, in a hook this branch rewrites; Fix size: one file | FAIL (non-blocking) |
| B02 | Standards checklist, 01: a rule in an `INVARIANTS.md` is still true | the changed `INVARIANTS.md` and `VOCABULARY.md` read in full | "A change that asks for the value already stored is accepted, whatever its author saw" is false for the relay price. It is A01, counted there. The other new rules hold | PASS |
| B03 | Lint clean | `pnpm exec oxlint --type-aware apps/last-loop-lepin packages/shared/persistence` | exit 0 | PASS |
| B04 | No type assertion beyond `as const` and `as unknown`, no `any` | grep on the source files of the changed folders | Only prose, import and export aliases, and the string `'any-account'` | PASS |
| B05 | Standards checklist, 04 and 11: a write in one transaction owned by the service | the three services read in full | The profile and the settings now read, judge and write under one `runInOneTransaction` | PASS |
| B06 | Standards checklist, 04: no wide-event field can identify a person | unhandled-error.middleware.ts | `'change.conflicting_fields': [...conflict.fields]` holds field names, never a value | PASS |
| B07 | Standards checklist, 03: untrusted input parsed with Zod, types derived | the schemas and change-conflict.utils.ts read in full | `EditionSettingsInput` is `z.infer`, and the refusal body goes through `changeConflictSchema.safeParse` | PASS |
| B08 | Standards checklist, 02: shared rules in `domain/` | runner-slug.core.ts | The slug rule had two copies, one per side. Both now import `buildRunnerSlug` | PASS |
| B09 | Standards checklist, other bullets | the changed source files read in full | No other finding | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so every run was made here. The lockfile change came from `main` and moves no dependency of this app.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 78c46408ce18a48f908c3ff05b76be2d632ba076 --coverage --reporter=verbose` | 0 (52 files, 701 tests, coverage 100 %). A run without `--changed` also passed, 160 files and 1970 tests | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 78c46408ce18a48f908c3ff05b76be2d632ba076 --reporter=verbose` | 0 (37 files, 446 tests) | PASS |
| C03 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 78c46408ce18a48f908c3ff05b76be2d632ba076 --reporter=verbose` | 0 (`seen-change.core.test.ts`, 18 tests) | PASS |
| C04 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | 0 | PASS |
| C05 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: a track and a rename are both kept, in either order | `keeps the track of one organiser and the rename of another when the %s`, api/src/edition/edition.service.test.ts:279. `expect(stored.displayName).toBe('renamed');` and `expect(stored.gpx.startLatLng).toEqual({ lat: 48.11, lng: -1.68 });` | PASS |
| D02 | 4b: the end is refused once it falls before the moved start | `refuses the end of one organiser once it falls before the start another moved`, edition.service.test.ts:318. `expect(shortened).toMatchObject({ reason: expect.any(EditionScheduleInvertedError) });` | PASS |
| D03 | 6b: the payment is answered as saved | `answers a saved payment when its runner is deleted before the bib is announced`, api/src/registration/admin-registration.controller.test.ts:222. `expect(paid.status).toBe(200);` | PASS |
| D04 | 7: a lost session and a lost network are said in French on a start, a change and a deletion | `says %s in words when a start, a change or a deletion fails`, site/src/routes/AdminPage.test.tsx:162. `expect(await screen.findByText(message)).toBeDefined();` | PASS |
| D05 | 7: a failure with no sentence of its own never shows its text | `answers %s with a sentence of its own on every action`, admin-errors.core.test.ts, with `[new Error('boom'), 'common.error']` | PASS |
| D06 | 9: every accepted name gives a runner, 64 characters, `runner` for emoji, `dora-2` | `accepts every name the form accepts, each under a valid slug of its own`, api/src/runner/runner.controller.test.ts:68. `expect(slugs).toEqual([` | PASS |
| D07 | 10: the edition form sends only what changed, then shows what the server saved | `sends the track alone from a page opened before a rename, then shows the new name`, EditionEditForm.test.tsx. `expect(sent).toEqual([{ gpxXml: TRACK, seen: { gpx: OPENED.gpx } }]);` | PASS |
| D08 | 10: the same for the settings | `sends only what its author changed, and shows what another organiser saved meanwhile`, RegistrationSettingsForm.test.tsx. `expect(sent).toEqual([` and the price field reads `'50'` | PASS |
| D09 | 10: the same for the profile | `sends only the detail its runner filled in`, RunnerProfileForm.test.tsx. `expect(sent).toEqual([{ licenceOrPpsNumber: 'PPS-1', …` | PASS |
| D10 | 10: the server keeps the fields a change does not name | `keeps the price of one organiser and the stations of another when the %s`, edition-settings.controller.test.ts:111, and `keeps the profile fields a change does not name`, registration.controller.test.ts:234 | PASS |
| D11 | 11: the second change of one edition field is refused, the first kept | `refuses the second of two changes of one %s, …`, edition.controller.test.ts:210, for five fields. `expect(refused.status).toBe(409);` and `.toEqual(kept)` | PASS |
| D12 | 11: the same with both requests under way | `refuses the second of two names sent at once, and keeps the first`, edition.service.test.ts:302. `expect(second).toMatchObject({ reason: { fields: ['displayName'] } });` | PASS |
| D13 | 11: the same for the settings, the stations as one field and the organisers as another | `refuses the second of two changes of one %s, …`, edition-settings.controller.test.ts:145, for six settings. The relay price is not one of them, see A01 and A02 | PASS |
| D14 | 11: the same for a profile detail | `refuses the second of two changes of one detail, …`, registration.controller.test.ts:247. `expect(refused.status).toBe(409);` | PASS |
| D15 | 11: a change is refused whole, its other fields included | **structural:** the refusal throws at edition.service.ts:268, edition-settings.service.ts:62 and auth.service.ts:306, each before the one write of its transaction | PASS |
| D16 | 11: the page names the stored value, keeps the typed one, shows the server's other fields, and replaces on a second press | `shows the name another organiser saved first, keeps the typed one, and replaces on a second press`, EditionEditForm.test.tsx. `expect(readNameField().value).toBe('Mine');`, the interval reads `'30'`, and the last body has `seen: { displayName: RENAMED_BY_ANOTHER.displayName, …`. The settings form has its own test | PASS |
| D17 | 11: a value is cut after 120 characters | `cuts a value over 120 characters`, stored-values.utils.test.ts. `expect(readNameOfLength(121)).toBe(` | PASS |
| D18 | 11: two people who ask for one value are both accepted | `expect((await change(first, opened)).status).toBe(200);` after the first change, in the tests of D11 and D13. No case has a relay price, see A01 | PASS |
| D19 | Decided: a refused profile asks for no place | `is said by %s, which asks for no place`, TeamJoinForm.test.tsx. `expect(sent).toEqual(['PUT /api/me/profile', 'GET /api/me/profile']);` | PASS |
| D20 | Decided: an end before the start rereads the record | `is true when the record moved under the form, and false for any other refusal`, change-conflict.utils.test.ts. `expect(isRefusedForOldValues(INVERTED)).toBe(true);` | PASS |
| D21 | Decided: the bib price alone keeps what a relay team pays | `keeps what a relay team pays when only the bib price changes`, edition-settings.controller.test.ts. `relayPriceCents: 4_000` | PASS |
| D22 | Data shapes: an older page's `slug` is ignored | `drops the slug an older page still sends, because the server makes it`, runner.schema.test.ts | PASS |
| D23 | Data shapes: a request without `seen` is not compared | `names nothing when the change says nothing seen, or sees a field the row lacks`, packages/shared/persistence/database/seen-change.core.test.ts | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `replaceSetupEdition` → `updateEditionSetup` (edition.service.ts:258) | Check-then-write | The conditional `UPDATE … WHERE slug AND status = 'setup' … RETURNING` of `claimEditionInSetup` locks the row and returns the values that are judged. Concurrent tests: edition.service.test.ts:279, :302 and :318 | PASS |
| E02 | `replaceEditionSettings` → `upsertEditionSettingsWithin` (edition-settings.service.ts:51) | Check-then-write | `requireEditionWithin` locks the edition row before the settings are read. Concurrent test: edition-settings.controller.test.ts:111, red when that line is removed. A probe with two `soloSeats` changes held on the lock answered 200 then 409 | PASS |
| E03 | `replaceAccountProfile` → `updateAccountProfile` (auth.service.ts:297) | Concurrent proof | The code holds: `.for('update')` at auth.repository.ts:215, and a probe with two phone changes held on the lock answered 200 then 409. No test of the branch holds it. With `.for('update')` removed, the 79 tests of the registration and auth files stay green, while the probe answers 200 twice and the first phone is lost in silence. Missing test: two `PUT /api/me/profile` of one `phone` through `runSecondWhileFirstWaitsOnHold`. Typed non-blocking because the shipped code is right | FAIL (non-blocking) |
| E04 | `createRunner` and `createConfirmedRunner` → `insertUnderFirstFreeSlug` (runner.service.ts) | Check-then-write | The primary key `(edition_slug, slug)`, claimed with `onConflictDoNothing`. Losing the claim tries the next counter. Concurrent test: `createRunner gives two runners of one name, created at once, two slugs`, runner.service.test.ts | PASS |
| E05 | Module-level state | Per-process state | The grep on the changed API folders prints `cachedClient` in google-identity.adapter.ts and `isColdStart` in wide-event.adapter.ts. Both are older than this revision and hold no rule | PASS |

## Blocking findings

- A01 — two organisers who both empty the relay price: the second is refused, where the spec accepts a change that asks for the stored value.
- A02 — the first bib price of an edition makes another organiser's first relay price refused, though nobody had set one.

## Non-blocking findings

- B01 — `useReplaceEdition` holds the saved edition and does not write it to the cache.
- E03 — no test fires two changes of one profile detail at once, and the suite stays green without the lock.

## Notes

- Behaviour 7 says "the admin form" for a lost session, a lost network and a gone edition. The settings form shows "Saving failed. Try again." for all three (RegistrationSettingsForm.tsx, `.catch(() => { setOutcome('failed'); })`), and a payment with a lost session reads the generic registration sentence. The tests the spec names cover the edition forms only. Should these two screens use the same sentences?
- When a change is refused and the reread then fails, the form shows the failure of the reread, such as "No connection. Try again.", and not the refusal. Nothing is written and a second press is refused again. Is that the sentence wanted?
- `CHANGE_CONFLICT` is written in `domain/change-conflict.core.ts` and in `packages/shared/persistence/database/seen-change.core.ts`. The shared one imports `node:util`, so the site cannot read it. Each has a test on the literal, and nothing ties the two. Should the server import the word of `domain/`?

## Verdict: FAIL
