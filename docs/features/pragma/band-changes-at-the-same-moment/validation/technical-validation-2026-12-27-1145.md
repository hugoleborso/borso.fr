# Technical validation — Two members act at the same moment, and nobody is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 13a9938e85cbe6fe2a3fd0e419fdf3adddef1a7a
- Run at: 2026-12-27T11:20:32Z
- Round: 2
- Reviewed: 22d2820df0349c1517d09f591967e72a802e5722
- Touched workspaces: @borso-app/pragma (reviewed here), @borso-app/last-loop-lepin (not reviewed here)

[The previous report](technical-validation-2026-12-27-1040.md) failed, so this round reads `0d08e6d1d5ee35938b49a411291149b83a8ef4d5..HEAD` only. The Pragma code of that range is in one commit, `22d2820df`. The other rows stand in the earlier reports and are left out. No commit message of the range dismisses a finding.

`main` was merged in once in the range, by `4bf8b5545`. It brought nothing under `apps/pragma` or `packages/shared`. The lockfile moved only fonts of another app, so no resolved dependency of Pragma changed.

The fix carries new scope, which has rows in A and D: the sentence that names what changed since a refused close, the margin of "Loading…", the name of a break after a refused rename, and the rule that a seen value is named as the server stores it. `apps/last-loop-lepin` and the change to `docs/standards/06-data-fetching.md` belong to `docs/features/last-loop-lepin/edition-changed-by-two-organisers/spec/spec.md` and are not reviewed here.

0 use cases routed to /visual-validation; out of scope for this report. Paths are relative to `apps/pragma/`. "Probe" means a temporary back-e2e test, run in this worktree with the real screens against the real API and a local Postgres, then removed. `git status --short` was empty after the last one.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Decided: "The state of a setlist nobody ever voted on is compared as closed, which is how the server answers it" | A member alone can open the first vote of a setlist | api/src/setlists/voting.repository.ts:158; api/src/setlists/setlists.core.ts:59 | The comparison now reads `{ ...stored, status: resolveSetlistStatus(stored.status) }`, so a stored `null` counts as `locked`. The server does not always answer it so. Only the list `GET /api/setlists` resolves it. `projectSetlist` spreads the raw columns, and `POST /api/setlists`, `PUT /api/setlists/:id` and `GET /api/setlists/:id` answer `status: null`. The phone keeps that answer in its row (site/src/lib/band/band-collections.setup.ts:118), and the menu of the setlist names it as seen (`seen: 'as-shown'`, SetlistHeaderActions.tsx). Two failing cases, probed with one member. (1) Create a setlist, open its menu, open a vote: the phone sends `{"status":"voting","seen":{"status":null}}` and gets `409 {"error":"change-conflict","fields":["status"]}`. (2) Rename a setlist nobody ever voted on, then open a vote from its menu: same body, same 409. Regression of `22d2820df`: with that one line put back to `stored ?? {}`, case 2 answers 200. In production 13 of 17 setlists have no status (read 2026-12-27) | FAIL (blocking) |
| A02 | Decided: "A text is trimmed before it is sent, so the text sent, the text stored and the text named next are one" | The text sent, stored and named next are one | site/src/components/organisms/ContactDetailsForm.tsx:39; ConcertPublicPagePanel.tsx:88; OutreachTemplateSheet.tsx:33; TransitionCommentModal.tsx:51 | `const contact = { phone: readTypedText(phone), email: readTypedText(email) };`. No save of a text was refused in C02 or in the probes | PASS |
| A03 | Decided: same sentence, "A text is trimmed before it is sent" | Every text is trimmed | site/src/routes/band/band-tasks.core.ts:216; site/src/routes/bars/bar-form.core.ts:110; site/src/routes/catalog/song-draft.core.ts | `notes: values.notes,`. Failing case, probed: the notes of a task typed " Une première fois " leave as `{"notes":" Une première fois ","seen":{"notes":""}}`. The same holds for the notes, city and contact of a bar, the details of an improvement, the notes of a song in a setlist and the structure of a song. The server does not trim these either, so what is stored and what is named next still agree, and no save is refused. The sentence of the spec is wider than the code | FAIL (non-blocking) |
| A04 | Decided | "A number of songs or a message to the bars nobody ever set is named as none" | site/src/routes/setlists/SetlistVotePage.tsx:130; site/src/routes/bars/BarsPage.tsx:236 | `const targetStored = setlist.data?.setlist.targetSongCount ?? null;` and `stored={outreachTemplateQuery.data?.body ?? null}` | PASS |
| A05 | Decided | "Opening or closing a vote sends the number of songs only when one was typed" | SetlistVotePage.tsx:131, :137, :145; site/src/lib/queries/voting.queries.ts | `const targetTyped = typedTarget?.count ?? null;`, and `targetSongCount === null ? { status } : { status, targetSongCount }` | PASS |
| A06 | Decided | "The name of a break typed on after a refused rename names the stored name again" | site/src/components/organisms/SetlistBreakRow.tsx:37 | `setTyped((current) => takeBackSentLabel(current, changedLabel, seen))` | PASS |
| A07 | Decided | "One sentence above the list names the first change since the refused close, by its kind and its song or break […] and counts the others" | site/src/components/organisms/VoteClosePanel.tsx:69, :93; vote-close-changes.core.ts | `t(firstChange.key, { title: firstChange.title })`, then `t('voting.changedSince.others', { count: otherChanges.length })` | PASS |
| A08 | Decided | "It stays until the vote closes or the member leaves the page" | SetlistVotePage.tsx:80, :271 | `setItemsRefused(closing.itemsSeen);`, a state of the page that no cancel clears | PASS |
| A09 | Decided | "Until then the page says 'Loading…', on the margin of the page" | SetlistVotePage.tsx:56, :254 | `const LOADING_CLASS = 'px-4 sm:px-9';`, set while `closingOutcome === 'loading'` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, the first message to the bars is refused | `22d2820df` site/src/components/organisms/OutreachTemplateSheet.tsx:29, `seen: props.stored`. Held by `one-member-alone.test.ts`, the message to the bars, which starts from no message | PASS |
| R02 | A02, closing a vote or applying a number is refused when no number was set | `22d2820df` site/src/routes/setlists/SetlistVotePage.tsx:130-134. Held by `one-member-alone.test.ts:436` and `:451`. The two cases of that row pass. The change made on the server for the state of the vote brings A01 of this report | PASS |
| R03 | A03, a second save is refused when the first text ended with a space or a line break | `22d2820df` ContactDetailsForm.tsx:39-40 and OutreachTemplateSheet.tsx:33-34. Held by `one-member-alone.test.ts:328`, with `['0600 ', '0699', ' 0700']` and `['Hello\n', 'Hello you ', 'Hello again']` | PASS |
| R04 | D01, no test starts from a value never stored | `22d2820df` test/one-member-alone.test.ts:47, `listNeverFilled`, and :370, `saves over $stored` | PASS |
| R05 | D02, no test saves twice a text the server trims | `22d2820df` test/one-member-alone.test.ts:328 and :338, on the real API and Postgres | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | the source the fix changed, read against the `reviewer` bullets | No finding | PASS |
| B02 | Lint and types | `pnpm exec oxlint --type-aware apps/pragma`, and `pnpm --filter @borso-app/pragma run typecheck` | exit 0 and exit 0 | PASS |
| B03 | No type assertion beyond `as const` and `as unknown`, no `any` | the added lines of the diff, read in full | None | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 0d08e6d1d5ee35938b49a411291149b83a8ef4d5` printed no gate and exited 1, so every run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 0d08e6d1d5ee35938b49a411291149b83a8ef4d5 --coverage --reporter=verbose` | 0 (183 files, 2210 tests, coverage 100 %) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 0d08e6d1d5ee35938b49a411291149b83a8ef4d5 --reporter=verbose` | 1 (72 files, 1102 tests passed, 1 failed). `test/one-member-alone.test.ts` and `test/two-members.test.ts` pass. `test/two-changes-to-one-row.test.ts` fails, output below | FAIL (blocking) |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

C02 fails on *keeps both changes of two different fields of 'PUT /api/setlists/:id/vote-status', whichever arrives first*. It failed again in 3 runs out of 3 of that file alone. It passes once voting.repository.ts:158 is put back to `stored ?? {}`, so it has the cause of A01: the test reads `status: null` from `GET /api/setlists/:id` and names it as seen.

```text
AssertionError: expected [ 409, 200 ] to deeply equal [ 200, 200 ]
 ❯ test/two-changes-to-one-row.test.ts:655:25
    655|         expect(answers).toEqual([200, 200]);
```

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Decided: the state of a setlist nobody ever voted on is compared as closed, after the phone kept the answer of a creation or a rename | (none found) `opens a vote from the page of a setlist nobody ever voted on` at test/one-member-alone.test.ts:459 opens the page on a list just read, where the state is already `locked`. No test creates or renames the setlist on the phone first, which is A01 | FAIL (blocking) |
| D02 | Decided: a text sent, stored and named next are one | `saves three times, each once the last is answered: $form` at test/one-member-alone.test.ts:328; `toEqual(NONE)` :334 | PASS |
| D03 | Decided: what is typed during a save is accepted | `saves what is typed while the last save is on its way: $form` :338; `toEqual(NONE)` :349, :353, :357 | PASS |
| D04 | Decided: a value stored empty or with an outer space is named as stored | `saves over $stored` :408, on six stored values; `toEqual(NONE)` :415 | PASS |
| D05 | Decided: a number never set is named as none, and sent only when typed | `opens a vote nobody ever opened, applies two numbers, then closes it` :436; `toEqual(NONE)` :439, :445, :448. `closes a vote whose number of songs was never set` :451 | PASS |
| D06 | Decided: the name of a break after a refused rename | `names the stored name of a break when its rename is refused while it is typed on` at site/src/routes/open-forms.test.tsx:785; `toEqual({ label: 'Raffle', seen: { label: 'Bar' } })` :804 | PASS |
| D07 | Decided: the sentence after a refused close | `names the first change since a refused close and counts the others, until the member leaves` at site/src/routes/setlists/SetlistVotePage.test.tsx:215; `toBe('Capo changed: So What, 1 other')` :241, and :244 after a cancel. With two phones, `findByText('Note changed: First')` at test/two-members.test.ts:676 | PASS |
| D08 | Decided: the kinds of change it can name | `names the song whose %s changed to %j` at site/src/components/organisms/vote-close-changes.core.test.ts, with the break and the order in the two tests that follow | PASS |
| D09 | Decided: "Loading…" on the margin of the page | `starts the word Loading on the margin of the page` at SetlistVotePage.test.tsx:247; `closest('.px-4.sm\\:px-9')` :262 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `updateVoteSettings` (api/src/setlists/voting.repository.ts:143) | Check-then-write | The row is claimed first by `.update(setlistTable).set({ name: sql… }).returning(…)`, so the comparison reads a locked row and a second change waits. Concurrent test: `refuses one of two changes of one field sent at the same moment, and keeps the other`, on `PUT /api/setlists/:id/vote-status`, at test/two-changes-to-one-row.test.ts:570, which passes. The value compared is wrong in the case of A01 | PASS |
| E02 | Per-process state | Module-level variables | The API change of the range adds an import and an expression, and no variable | PASS |

## Blocking findings

- A01 — a member who creates or renames a setlist, then opens its first vote from the menu, is refused against nobody. The server compares the state as closed, and answers it as none in the creation and the rename.
- C02 — the back-e2e test of two changes to `PUT /api/setlists/:id/vote-status` fails at every run, for the same cause.
- D01 — no test opens a vote after the phone kept the answer of a creation or a rename.

## Non-blocking findings

- A03 — the spec says a text is trimmed before it is sent, and several notes and fields leave as typed. No save is refused for it.

## Notes

- A refusal of A01 should last until the phone reads the list again, because the list answers `locked` (inferred from the code, not probed).
- The message of `22d2820df` says that every field a form sends is saved three times against the real API. The table of `one-member-alone.test.ts` has no row for the contact and email of a bar or the end key of a song. These three were probed here and pass. Should the table hold them, and the other fields it leaves out, such as the album of a song?
- The sentence after a refused close also names a note that was cleared, which never refuses a close. Is it meant to name that one first, before the change that did refuse it?
- The probes ran on local Postgres. The production counts come from `scripts/db-read.sh`, read only.

## Verdict: FAIL
