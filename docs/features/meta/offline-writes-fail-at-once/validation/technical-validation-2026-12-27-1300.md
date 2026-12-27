# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: f1f130a1dcdf1b151933d34475c0fe302ead6fe1
- Run at: 2026-12-27T07:24:39Z
- Round: 1
- Reviewed: f5756c3a056b56eef80246963b5f00495e5f11e9
- Touched workspaces: `@borso-app/last-loop-lepin`

This is a round 1 on the revision made since [`technical-validation-2026-12-27-1200.md`](technical-validation-2026-12-27-1200.md), a round 2 that failed. The base is its `Reviewed:` line. The revision is two commits, `00ad59840` and `f5756c3a0`, and no merge. It rewrites one sentence of G19, adds G24, and fixes A03, A05 and D04 of the last report. Every other row of the spec stands in the earlier reports. No commit message dismisses a finding.

2 use cases routed to /visual-validation (a refusal holds on one line and leaves every field of « Inscriptions » above « Enregistrer » at 375 x 553; the message under the dates and the one of a wrong WhatsApp link stay clear of the buttons); out of scope for this report.

In the tables, `LL` is `apps/last-loop-lepin/site/src/components/organisms`, `API` is `apps/last-loop-lepin/api/src` and `EDITIONS` is `apps/last-loop-lepin/site/src/lib/queries/editions.ts`. « Red » means that I put the defect back and the test named went red. « Green » means that I put it back and every core test related to the file still passed. Every probe was undone.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G19 | "One short sentence […] names the parts both changed, then counts the ones that do not fit, as « +3 »" | LL/admin-errors.core.ts:298-309; LL/AdminFailure.tsx:20-24 | `if (longer.length > LONGEST_LIST_OF_CHANGED_NAMES) break;`, then `` return hiddenCount === 0 ? shown : `${shown} +${hiddenCount}`; `` | PASS |
| A02 | G24 | "A refused « Démarrer » leaves what the organiser typed" | EDITIONS:263 | `if (snapshot.previousCurrent?.edition?.status === 'setup') return snapshot;`. The cache is not written before the answer, so `EditionEditForm` stays mounted | PASS |
| A03 | G24 | "The race shows as started once the server says so", when the list of editions was never read, or is up to date | EDITIONS:267-269 | `onSuccess: (_answer, variables) => { writeTheStatusIntoTheCaches(queryClient, variables); }`. Both cases run in jsdom, the current edition is `lepin-2027`, `live` | PASS |
| A04 | G24 | The same, when the list of editions was read before another organiser created the race | EDITIONS:93-95 | `writeTheCurrentEditionDerivedFrom(queryClient, nextList);` replaces the current edition with one chosen from the list in the cache, and `writeTheStatusIntoTheCurrentEdition` then finds another slug and changes nothing. **Case, run in jsdom:** the list in the cache holds `lepin-2026`, finished. The current edition is `lepin-2027`, in setup. Press « Démarrer », and the server answers `live`. The current edition becomes `lepin-2026`, `finished`, in place of `lepin-2027`, `live`. **On the screen, by reading:** open « Archives » (the only reader of the list), let another organiser create the edition, then open the page of the organisers, which reads the current edition again and not the list. After « Démarrer » every tab holds last year's race until the current edition is read again, and nothing in the mutation asks for that read. Introduced: the derivation is pre-existing (it ran in `onMutate`), and this branch now runs it on the answer, against a sentence it adds to the spec. `3b129d43a` removed the same guess from the answer of a deletion. Fix size: one file | FAIL (blocking) |
| A05 | G22 | The slug of a confirmed runner whose long name is taken (A05 of the last report) | API/runner/runner.core.ts:35-36 | `` return `${base.slice(0, MAXIMUM_RUNNER_SLUG_LENGTH - ending.length)}${ending}`; ``. The limit is the one `runnerSlugSchema` reads | PASS |
| A06 | G22 | The test sign-in form (A03 of the last report) | API/\_\_test/test-seed.schema.ts:4-5 | `TEST_SUBJECT_PREFIX.length + MAXIMUM_EMAIL_LENGTH`, 259, which is `test-` and an address of 254. The column is a `text`, with no limit | PASS |

## B. Code cleanliness

`scripts/pre-push-passed.sh f1f130a1dcdf1b151933d34475c0fe302ead6fe1` printed `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint`.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "a limit or a rule written in a site does not restate one the API enforces under another name" | The changed source files read in full | `MAX_SLUG_LENGTH = 64` left API/runner/runner.core.ts, which now reads `MAXIMUM_RUNNER_SLUG_LENGTH` from `domain/`, as the note of the last report asked | PASS |
| B02 | Standards checklist, other bullets | The seven changed source files read in full, against each `reviewer` bullet and the blueprints `query-optimistic-mutation` and `core-decision` | No finding | PASS |
| B03 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` on the changed source files | Only `as const` | PASS |
| B04 | Lint and types | pre-push | `oxlint` and `typecheck-last-loop-lepin` passed on this commit | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `test:core`, not run again: `scripts/pre-push-passed.sh f1f130a1dcdf1b151933d34475c0fe302ead6fe1` printed `tests-last-loop-lepin` for this commit and range | passed in pre-push | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed f1f130a1dcdf1b151933d34475c0fe302ead6fe1 --reporter=verbose`; 35 files, 422 tests, `runner.service.test.ts` and `test-seed.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` in `api`, `site` and `domain` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G19, the parts that fit are named and the others counted | `'names every part that fits on one line, and counts the others'`, LL/admin-errors.core.test.ts:240; ``expect(selectShownNames([half, `${tail}b`, 'Fin'])).toBe(`${half} +2`)``. Red with a limit of 39, with 41, and without the count | PASS |
| D02 | G19, the same on the screen | `'names the parts that fit on one line, and counts the others'`, LL/registration-settings-form.hook.test.tsx:263; `toMatch(/^Changé entre-temps : .+ \+\d\.$/)`. Red when the screen joins every name | PASS |
| D03 | G24, a refused start leaves what was typed | `'keeps what was typed when the start of the race is refused, and shows the race once it is started'`, LL/registration-settings-form.hook.test.tsx:274; `expectField(setup.name, 'Mine')` after the alert. Red with the optimistic write back, as is `'says that the race did not start, on the form that stays, until the next try'`, `apps/last-loop-lepin/site/src/offline-writes.test.tsx:286` | PASS |
| D04 | G24, the race shows as started once the server says so, with no list read | The same test; `expect(screen.queryByRole('button', { name: setup['start-action'] })).toBeNull()`. Red without the write of `onSuccess` | PASS |
| D05 | G24, the same with a list of editions in the cache | (none found). The test of D04 never reads the list. **Case:** the one of A04, wrong today with every test green | FAIL (blocking) |
| D06 | G22, the slug of a confirmed runner with its counter (D04 of the last report) | `'keeps the counter inside the 64 characters a punch takes'`, API/runner/runner.core.test.ts:112; `` toBe(`${'a'.repeat(61)}-10`) ``. Red | PASS |
| D07 | G22, the longest address of the test sign-in form | (none found). **Case:** write 255 again in API/\_\_test/test-seed.schema.ts:5. An address of 253 characters is refused, and the related tests stay green. No player meets this form | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `createConfirmedRunner` → `didInsertConfirmedRunner` (API/runner/runner.repository.ts:90), whose slugs this revision shortens | Can two runners take one shortened slug? | Held by the primary key of the runners. `.onConflictDoNothing({ target: [runnersTable.editionSlug, runnersTable.slug] })`, and a lost claim tries the next candidate. `'createConfirmedRunner gives two simultaneous confirmations two different bibs'` (API/runner/runner.service.test.ts:157) fires them with `Promise.all` | PASS |
| E02 | No other write path or state | Does the revision write to a database or keep state? | `git diff --name-only f1f130a1dcdf1b151933d34475c0fe302ead6fe1 HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing, and no module-level state is added | PASS |

## Blocking findings

- A04 — After « Démarrer », the page of the organisers shows last year's race when the list of editions was read before the new one was created.
- D05 — No test starts a race with a list of editions in the cache. It is the test A04 needs.

## Non-blocking findings

- D07 — No test holds the longest subject of the test sign-in.

## Notes

- A04 comes from a function that finishing a race also uses, in `onMutate` and now in `onSuccess`. Should the fix cover both statuses?
- `selectShownNames` never cuts the first name, so a place of 80 letters gives a sentence of about 105 characters. Does it hold on one line at 375 px, as G19 now says? This is for the visual validation.
- On a short phone every refusal is now written at 11 px, a name of 10 letters included (LL/AdminFailure.tsx:6-10). G4 still says that a name is written smaller past 40 characters. Should the spec say it?
- With the optimistic write removed for every status, every related test stays green. The finish of a race then waits for the server. D3 speaks of an optimistic write, so is one of the finish worth a test?
- The prefix `test-` is written in LL/TestSignInForm.tsx:32 and in API/\_\_test/test-seed.schema.ts:4. A longer one in the form alone would bring the last A03 back. Should both read one constant?

## Verdict: FAIL
