# Technical validation — Two members act at the same moment, and nobody is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 13a9938e85cbe6fe2a3fd0e419fdf3adddef1a7a
- Run at: 2026-12-27T10:12:00Z
- Round: 1
- Reviewed: 0d08e6d1d5ee35938b49a411291149b83a8ef4d5
- Touched workspaces: @borso-app/pragma (reviewed here), @borso-app/last-loop-lepin (not reviewed here)

[The previous report](technical-validation-2026-12-27-0935.md) was a round 2, so this is a round 1 on the revision made since its `Reviewed:` commit. The Pragma code of that revision is in `31e375012` and `c2330747d`. The other rows stand in the earlier reports and are left out. No merge is in the range, and no commit message dismisses a finding.

`apps/last-loop-lepin` belongs to `docs/features/last-loop-lepin/edition-changed-by-two-organisers/spec/spec.md` and is not reviewed here.

0 use cases routed to /visual-validation; out of scope for this report. Paths are relative to `apps/pragma/`. "Probe" means a temporary back-e2e test, run in this worktree with the real screens against the real API and a local Postgres, then removed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Decided: each change says what its author saw; "no member is refused against their own change" | The message to the bars is saved when nobody else changed it | site/src/routes/bars/BarsPage.tsx:135; site/src/components/organisms/OutreachTemplateSheet.tsx:24; api/src/outreach/outreach.repository.ts:33 | `defaultValues: { body: props.template, seen: props.template }`, where `template` is the default text when nothing is stored. The server compares with `{ body: null }`. Failing case, probed: no message was ever saved, one member opens "Outreach message", types "Hello" and saves. The request names the default text as seen and gets `409 {"error":"change-conflict","fields":["body"]}`. A second press gets the same 409. The band cannot save its first message from this form. Production holds 0 rows in `outreach_template` (read 2026-12-27), so this is the case the band meets. Introduced by `31e375012`: before it, the phone named the stored `null` (read in the code) | FAIL (blocking) |
| A02 | Decided: same | The number of songs and the state of a vote are saved when nobody else changed them | site/src/routes/setlists/SetlistVotePage.tsx:125-131; api/src/setlists/voting.repository.ts:154 | `const targetShown = board.data?.targetSongCount ?? DEFAULT_TARGET_SONG_COUNT;` goes into `voteSeen`. The board already turns a stored `null` into 15 (site/src/lib/queries/voting.utils.ts:36), and the server compares with the stored `null`. Two failing cases, probed on a setlist whose number was never set, with one member. "Close the vote" with no point given sends `{"status":"locked","targetSongCount":15,"seen":{"status":"voting","targetSongCount":15}}` and gets 409 on `targetSongCount`, so the vote stays open. Typing 12 then "Apply" sends `{"targetSongCount":12,"seen":{"targetSongCount":15}}` and gets the same 409. In production 14 of 17 setlists have no number (read 2026-12-27). The first case comes from this revision. The second dates from `a0f801563`, on this branch, and the earlier review missed it (both read in the code) | FAIL (blocking) |
| A03 | Decided: "What is typed while a save is on its way names what that save wrote, so no member is refused against their own change" | It holds on the two forms that stay open after a save | site/src/components/organisms/ContactDetailsForm.tsx:34; OutreachTemplateSheet.tsx:26 | `formApi.setFieldValue('seen', typed)` and `formApi.setFieldValue('seen', body)` keep the raw text, while the server trims it (api/src/members/members.schema.ts:39, api/src/outreach/outreach.schema.ts:15). Failing cases, probed with one member. Phone "0600 " with a trailing space is saved, answered "0600". Typing 0699 and saving sends `{"phone":"0699","seen":{"phone":"0600 "}}` and gets 409. The message "Hello\n" is saved, answered "Hello". Typing "Hello you" sends `seen: {"body":"Hello\n"}` and gets 409. The member is refused against their own change | FAIL (blocking) |
| A04 | Decided: other forms (A01 of the previous report) | A task draft resumed twice sends only what was typed | site/src/components/organisms/TaskForm.tsx:101 | `kept.keep(closeTaskDraft(seenNow.current, form.state.values, kept.draft))`, which returns the `seen` of this opening | PASS |
| A05 | Decided: other forms (A02 of the previous report) | The contact details send the typed field alone, with the value it had at the opening | site/src/components/organisms/ContactDetailsCard.tsx | `...selectTypedFields(readContact(values), readContact(opened)), seen: readContact(opened)` | PASS, except A03 |
| A06 | Decided | "The phone fills in nothing on its own" | site/src/lib/queries/change-request-body.core.ts:46; site/src/lib/band/band.setup.ts:273 | `original: opened.data?.seen ?? original`, and `nameWhatAuthorSaw(input, seen)`. The row held is read only for `as-shown` | PASS |
| A07 | Decided | "The compiler refuses a change whose form leaves out the value seen of a field it can send" | site/src/lib/band/refused-changes.core.ts | `SeenOf<Body> = { readonly [Field in keyof Body]-?: SeenValue }`, and `ChangeOf` / `FieldChangeOf` type the variables of each form's change | PASS |
| A08 | Decided | The message to the bars and the name of a break keep the text being typed | site/src/components/organisms/SetlistBreakRow.tsx:47; OutreachTemplateAction.tsx | `setTyped((earlier) => ({ text: target.value, seen: earlier?.seen ?? label }))`, and `key={template}` is gone from the sheet | PASS |
| A09 | Decided | "A refused save takes that back" | site/src/routes/bars/BarsPage.tsx:172; TaskForm.tsx:89 | `onError: () => setOpenedBar((current) => replaceOpened(current, sentBar, openedBar))`, and `seenNow.current = seen;`. Members and concerts do as bars do. Improvements, inspirations, instruments and gear move on only after `await whenSaved(...)`, which throws on a refusal | PASS |
| A10 | Decided | Two places name, at the second press, the note the phone holds by then | site/src/components/molecules/latest-text-save.hook.ts | `if (text !== null) sendSeeing(text, null);`, read as `'as-shown'` by entry-note-save.hook.ts. The note between two songs is unchanged and passed as A09 of the previous report | PASS |
| A11 | Decided | "A deletion always goes through" | docs/standards/04-backend-architecture.md:239 | "In Pragma, a deletion is the exception. It goes through over a change its author never saw, without a message". No deletion code changed in this revision | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | the changed source of the revision read against the `reviewer` bullets | No finding beyond A01 to A03 | PASS |
| B02 | Lint and types | `pnpm exec oxlint --type-aware apps/pragma`, and `pnpm --filter @borso-app/pragma run typecheck` | exit 0 and exit 0 | PASS |
| B03 | No type assertion beyond `as const` and `as unknown`, no `any` | grep on the added lines of the diff | None in Pragma source. The matches are sentences of comments and reports | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 13a9938e85cbe6fe2a3fd0e419fdf3adddef1a7a` printed nothing and exited 1, so every run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 13a9938e85cbe6fe2a3fd0e419fdf3adddef1a7a --coverage --reporter=verbose` | 0 (134 files, 2061 tests, coverage 100 %), `open-forms.test.tsx`, `change-of.types.test.ts` and `band-tasks.core.test.ts` among them | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 13a9938e85cbe6fe2a3fd0e419fdf3adddef1a7a --reporter=verbose`. No api/ or domain/ file changed, but `test/two-members.test.ts` did | 0 (1 file, 16 tests, `test/two-members.test.ts`) | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Decided: a change nobody else touched is accepted, when the screen shows a default for a value never stored | (none found) `open-forms.test.tsx:174` stores `{ body: 'Hello' }`, and `SetlistVotePage.test.tsx:35` stores `targetSongCount: 1`. No test starts from an empty value, which is A01 and A02 | FAIL (blocking) |
| D02 | Decided: a member is not refused against their own change, when the server trims what was typed | (none found) `names, at the second save of %s, what the first one wrote` at open-forms.test.tsx:594 types texts with no outer space and stubs the server, which is A03 | FAIL (blocking) |
| D03 | Decided: 17 forms send what was typed and what was seen, contact details and message to the bars included | `sends of $form what its author typed and what they saw, and nothing else` at site/src/routes/open-forms.test.tsx:561; `toEqual([sent])` :570 | PASS |
| D04 | Decided: a task resumed twice | `sends of a task resumed twice the title alone, whatever notes came last: %s` :672; the body `{ title: 'New strings', seen: { title: 'Strings' } }` :695 | PASS |
| D05 | Decided: a form left open after a refusal is refused again | `is refused again at a second press on %s, which names what its author opened it on` :614, on six forms; `toEqual([sent, sent])` :646. It also holds "A refused save takes that back" | PASS |
| D06 | Decided: exception of the note between two songs | `names, at a second press after a refusal, the note the phone holds by then` at TransitionCommentModal.test.tsx:140; `toEqual([… seen: { comment: 'Slow' } …, … seen: { comment: 'Drums alone' } …])` :163 | PASS |
| D07 | Decided: exception of the retry button of a note | `names the note its author typed over, then the one the phone holds when asked again` in entry-note-save.hook.test.tsx; `{ notes: 'Slow', seen: { notes: 'Fast' } }` :94 | PASS |
| D08 | Decided: the name of a break keeps the text being typed | `keeps the name of a break being typed, and names the one its author typed over` at open-forms.test.tsx:650; `toHaveProperty('value', 'Raf')` :661, `seen: { label: 'Bar' }` :664 | PASS |
| D09 | Decided: the message to the bars keeps the text being typed | the case `the message to the bars` of D03, which seeds "Good morning" under the open sheet and expects `{ body: 'Good evening', seen: { body: 'Hello' } }` | PASS |
| D10 | Decided: the compiler refuses a change that leaves out a value seen | `refuses to type-check while a field it can send has no value seen` at site/src/lib/band/change-of.types.test.ts:11; five `@ts-expect-error` lines, which B02's typecheck would report if unused | PASS |
| D11 | Decided: what is typed during a save names what that save wrote | `names, for what is typed on %s during its save, what that save wrote` at open-forms.test.tsx:704, on 12 forms; `seen: { [String(written)]: typed }` :734. The vote page: `names the state it shows and the number just sent, when one is typed while the vote closes` at SetlistVotePage.test.tsx:145 | PASS |
| D12 | Decided: a task closed during its save, accepted or refused | `names what the save wrote when a task is closed during it, then typed on` :740, `seen: { title: 'Sent' }` :757; `keeps what is typed on a task while its save is being refused` :760, `seen: { title: 'Picks' }` :781 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added | Write paths and per-process state | `git diff --stat` of the range shows no file under `apps/pragma/api` or `apps/pragma/domain`. The server's comparison and its races stand in the earlier reports | PASS |

## Blocking findings

- A01 — the first message to the bars is always refused, because the form names the default text as seen while nothing is stored.
- A02 — on a setlist whose number of songs was never set, closing a vote with no point given and applying a number are both refused.
- A03 — a second save of the contact details or of the message to the bars is refused when the first one ended with a space or a line break.
- D01 — no test starts a form from a value never stored.
- D02 — no test saves twice a text the server trims.

## Non-blocking findings

- None.

## Notes

- A01 to A03 share one cause: the value named as seen is the one drawn or typed, and the server compares it with the one stored. Is there another field where the screen draws something else than what is stored? The other forms were read for this and none was found, but only these three were probed.
- When the rename of a break is refused while its author is already typing again, the text typed next names the refused name, not the stored one (SetlistBreakRow.tsx:47). After a conflict both would be refused, so nothing is lost. Should "A refused save takes that back" cover this row too?
- The probes ran on local Postgres. The production counts come from `scripts/db-read.sh`, read only.

## Verdict: FAIL
