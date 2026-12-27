# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: a367d8d3870a8b86c71a834c611136b561484ebf
- Run at: 2026-12-27T06:37:44Z
- Round: 1
- Reviewed: 5e1c2b358bb620ee12ad0024752bdf150fa4e2c6
- Touched workspaces: `@borso-app/last-loop-lepin`

This is a round 1 on the revision made since [`technical-validation-2026-12-27-0900.md`](technical-validation-2026-12-27-0900.md), which was a round 2. The base is its `Reviewed:` line. The revision is `4430f2d6f` and `0eba56872`. `5e1c2b358` merges `main`, and only `CLAUDE.md` needed its conflict resolved, so what `main` brought is left out. The revision touches G19 and the layout part of G15, and adds tests for G17 and G20. Every other row of the spec stands in the earlier reports. No commit message dismisses a finding of the last report.

2 use cases routed to /visual-validation (G15, the fields of « Inscriptions » above « Enregistrer » at 375 x 553 and at 667 x 375, now with a refusal that names several settings); out of scope for this report.

In the tables, `LL` is `apps/last-loop-lepin/site/src/components/organisms` and `API` is `apps/last-loop-lepin/api/src/edition`. « Red » means that I put the defect back and the test named went red. Every probe was undone.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G19 | "One short sentence names every part both changed", for an edition, on the server (A05 and E03 of the last report) | API/edition.service.ts:233-235; edition.controller.ts | `if (conflicts.length > 0) {` … `throw new EditionPartChangedError(conflicts, saved);`, answered as `parts: error.parts` | PASS |
| A02 | G19 | The same for the registration settings, stations included | API/edition-settings.service.ts:90-96; edition-settings.controller.ts | `throw new SettingsPartChangedError(conflicts, saved);`, answered as `changed: error.changed` | PASS |
| A03 | G19 | The sentence on the screen lists all of them | LL/admin-errors.core.ts:188 and :271; AdminFailure.tsx:20 | `changedParts: changed.data.parts.map((part) => ({`; `?.map((part) => ('name' in part ? part.name : t(part.labelKey))).join(', ')`; both locales read « Changé entre-temps : {{name}}. » and "Changed meanwhile: {{name}}." | PASS |
| A04 | G19 | "the later one is refused and writes nothing" | API/edition.service.ts:235; edition-settings.service.ts:96 | Both throws come before `didUpdateEditionInSetup` and `upsertEditionSettingsWithin`, inside `runInOneTransaction` | PASS |
| A05 | G19 | "What the organiser typed stays …, and pressing the button again sends their change" | LL/registration-settings-form.hook.ts; EditionEditForm.tsx | `holdValues(takeSavedSettings(typed, typed.seen, saved), true);`, unchanged by this revision. The saved values become the seen ones only after every conflict was named | PASS |

## B. Code cleanliness

`scripts/pre-push-passed.sh` printed no gate, so the runs are mine.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "each test named under a rule asserts that rule" | API/INVARIANTS.md read in full | « the later one is refused with the name of every such part » is held by `edition.service.test.ts` › `refuses the later of two changes to the %s, …` (:292). Each of its rows conflicts on one part, `parts: [part]` (:307). **Case:** throw `conflicts.slice(0, 1)` in edition.service.ts:235. That test stays green, and only `edition.controller.test.ts:89` goes red. The rule is tested, but the line names the wrong test. Introduced: this branch; Fix size: one line, or one more row with two parts in the service test | FAIL (non-blocking) |
| B02 | Standards checklist, other bullets | The eight changed source files and INVARIANTS.md read in full | The two rules of INVARIANTS.md that the last report found untrue (its B01) are now true. `edition.conflicting_parts` holds field and station names, no address. The bodies are parsed with Zod. No other finding | PASS |
| B03 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` on the changed files | Only `as const`, `expect.any(…)` in tests, and prose | PASS |
| B04 | Lint, types, vocabulary | `pnpm exec oxlint --type-aware apps/last-loop-lepin`; `run typecheck` in the workspace; `scripts/check-vocabulary-paths.sh` | the three exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed a367d8d3870a8b86c71a834c611136b561484ebf --coverage --reporter=verbose`; 20 files, 362 tests, `admin-errors.core.test.ts`, `registration-settings-form.hook.test.tsx` and `offline-writes.test.tsx` among them. 100 % on the measured file | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed a367d8d3870a8b86c71a834c611136b561484ebf --reporter=verbose`; 35 files, 421 tests | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G19, two parts of an edition, in the answer | `'answers 409 with the part that changed meanwhile and the saved edition, and logs the part'`, API/edition.controller.test.ts:89; `parts: ['displayName', 'intervalMinutes'],`. Red | PASS |
| D02 | G19, a setting and a station, in the answer, and nothing written | `'refuses the later of two changes to one %s with each name and the saved settings, and takes it once seen'`, row « setting and one station », API/edition-settings.controller.test.ts:162; `changed,` in the expected body, then `expect(await readSettings(cookie)).toEqual(saved)`. Red | PASS |
| D03 | G19, every part on the screen, for an edition and for the settings (D05 of the last report) | `'names every refused part, so that pressing again replaces none in silence'`, LL/registration-settings-form.hook.test.tsx:230; `changedMeanwhile(setup.name, setup.interval)` and `changedMeanwhile(config['solo-seats'], 'Col')`. Red for each. Also LL/admin-errors.core.test.ts:33 and :238 | PASS |
| D04 | G19, what was typed stays, the rest follows, the second press sends | `'names the refused part of an edition, keeps what was typed, takes the rest, and sends it again'`, LL/registration-settings-form.hook.test.tsx:205; `expectField(setup.name, 'Mine')`, `expectField(setup.interval, '45')`, `await untilSent(2)` | PASS |
| D05 | G20, the page shows an edition that started while it was changed (D10 of the last report) | `'shows the edition started when it started while its change was typed'`, LL/registration-settings-form.hook.test.tsx:257; `expect(screen.queryByRole('button', { name: setup['update-action'] })).toBeNull()`. Red without `onError` in `useReplaceEdition` | PASS |
| D06 | G17, the kilometres do not wait (D12 of the last report) | `'waits for every read before the line of places, but not for the kilometres, with %s unread'`, apps/last-loop-lepin/site/src/offline-writes.test.tsx:788; `toMatch(/1er · 3,\d KM.*Alice3,\d km/s)`. Red for the card and for the list | PASS |
| D07 | G15, the form tightens under a refusal of its save | LL/registration-settings-form.hook.test.tsx:230; `expect(save.closest('form')?.dataset.tight).toBe('true')`. Red. Whether it then fits is routed to /visual-validation | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `replaceSetupEdition` → `didUpdateEditionInSetup` (API/edition.service.ts) | Check-then-write | Unchanged: `const saved = await lockEdition(executor, slug);` reads the row `FOR UPDATE` in the transaction that writes it, and the write keeps its condition on `setup`. The last report proved it red without the lock. Concurrent test at API/edition.service.test.ts:292, `runSecondWhileFirstWaitsOnHold(…)`, green in C02 | PASS |
| E02 | `replaceEditionSettings` → `upsertEditionSettingsWithin` (API/edition-settings.service.ts) | Check-then-write, the first save included | Unchanged: `await lockEdition(executor, editionSlug);`, then the upsert on the primary key. Concurrent test `'keeps both first saves of two organisers who set different parts at once: %s'`, API/edition-settings.controller.test.ts, green in C02 | PASS |
| E03 | The second press after a refusal, on both paths (E03 of the last report) | Does a change win in silence? | No. Every conflict is named before the saved values become the seen ones. See A01 to A03, D01 to D03 | PASS |
| E04 | State kept per process | Does the revision add a module-level variable to the API? | None in the four changed API source files | PASS |

## Blocking findings

None.

## Non-blocking findings

- B01 — Last Loop API: the rule that every changed part is named cites a test that only ever changes one part.

## Notes

- `isRefused` comes from the mutation of the form on screen, while the message is held by the page. An organiser who saves, opens another tab and comes back before the answer would, by reading, see the refusal over a form that is not tightened. Does it still fit at 375 x 553 with the finish prompt? This is for /visual-validation, and was not measured here.
- `isRefused` also stays true, by reading, after a setting changes and the message goes, until the next save. On a phone taller than 667 px the form then stays compact with no message on it. Is that wanted?

## Verdict: PASS
