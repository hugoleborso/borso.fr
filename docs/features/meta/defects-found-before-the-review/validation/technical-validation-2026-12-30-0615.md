# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 3d3677712c970d9baa37c08e17a2fb16bd727ca9
- Run at: 2026-12-30T06:53:00Z
- Round: 1
- Reviewed: 0965ed9882e338329044f42674362d76491d43db
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/pragma, @borso-app/borsouvertures, root tooling (`scripts/`), `docs/`

This is round 1 on the revision made since [`0441`](./technical-validation-2026-12-30-0441.md), which passed. It reads five commits, `3ca7a34c0` to `0965ed988`, with no merge. The other rows of the inventory stand in the earlier reports and are left out. No commit message dismisses a finding of `0441`. A02 and A03 check its two non-blocking findings, which `3ca7a34c0` says it fixes.

The revision also changes the behaviour of [`sends-that-carry-their-subject`](../../sends-that-carry-their-subject/spec/spec.md), whose new sentence under *Decided while building* gives rows A04 to A08.

0 use cases routed to /visual-validation; out of scope for this report. The visual report added by this revision, `visual-validation-2026-12-30-0450.md`, ends on FAIL and was run before the fixes.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 22 | "the first item now holds the unbroken name. The command names the password sheet when its fix is removed" | scripts/screens/screen-walk.core.ts:161 | `index % 2 === 0`. As shipped, `pnpm screens` finds no defect on Last Loop (4320 measures), Pragma (7056) and Borsouvertures (3498). With the six class fixes removed it names each place: `dialog "Nouveau mot de passe", scrolls sideways: 598 px in 375 px`, the relays (`no whole row`), the keypad (`555 px in 553 px`), the recording sheet, the sketch clips (`covered`) and the lines of Borsouvertures (`cut`) | PASS |
| A02 | Behaviour 9; `0441` A03 | The failure row says "No connection." beside its button, without a second "Try again" | apps/last-loop-lepin/site/src/components/organisms/first-read-failure.core.ts:104 | `'self-punch.no-connection': 'common.unread-offline'`, « No connection. » and « Pas de connexion. » in the two catalogues, line 5 | PASS |
| A03 | Behaviour 9; `0441` D04 | A test opens the team page, then answers 404 | apps/last-loop-lepin/site/src/routes/failed-refresh.test.tsx:211 | `Response.json({ error: 'team-not-found' }, { status: 404 })`. See D04 | PASS |
| A04 | Sends, Decided; behaviour 19 | A refused cancellation of a punch opens on the name of its runner | PunchPanel.tsx:176 | `about: mark.name`, set from `runner.displayName`. The bar keeps its bib through `mark.label` | PASS |
| A05 | Sends, Decided; behaviour 20 | A new password refused after another refusal joins it, from the sheet of a runner | RegistrationsPanel.tsx:277 | `onFailureChange((shown) => joinNamedFailure(shown, refusal));` | PASS |
| A06 | Sends, Decided; behaviour 20 | The same, from the « Mot de passe » segment of the same panel | RegistrationsPanel.tsx:110 | `<PasswordResetCard place="tab" onFailureChange={onFailureChange} />` hands over a refusal with no name, which replaces the alert. **Failing case, run:** « Marquer remboursé » of Bob is in flight, the organiser opens « Mot de passe » and sends a new password for `alice@example.test`. Bob's refund is refused → « Bob Petit · Pas de connexion. Réessaie. ». The password is refused → the page says only « Réinitialisation impossible. Réessaie. ». Nothing says any more that Bob's refund was not recorded. This is row 28c of the visual report through the other door. `joinRefusals` also returns the later refusal alone when it has no `about` (send-refusal.core.ts:35), so passing it the join is not enough: the refusal needs its subject, such as the email. Introduced: pre-existing (#558). Fix size: one file, perhaps two | FAIL (blocking) |
| A07 | Sends, Decided | "joins it under the list, **each reason under its own name**" | send-refusal.core.ts:36 | `shown.key === refusal.key ? refusal : buildMessage('registration.error.generic')`. **Failing case, run:** the refund of Bob then the password of Alice are refused → « Bob Petit, Alice Martin · Une erreur est survenue. Réessaie. », one generic reason under both names. The code follows behaviour 20 of that spec, so the sentence is what is wrong. Introduced: this branch. Fix size: one line of the spec | FAIL (non-blocking) |
| A08 | Sends, Decided | On the page where a runner records his own punch, a lost connection keeps its sentence | self-punch.core.ts:164 | `if (event.type === 'network-error') return 'self-punch.no-connection';`, the event the dialog reads too | PASS |
| A09 | Commit `e635d7cce` | A refused password stays said in its sheet | admin-errors.core.ts:262, RegistrationsPanel.tsx:223 | `refusal?.requestId === openRequestId ? refusal.failure : null`, cleared by `setSheetRefusal(null)` when a sheet opens. **Failing case, run:** Alice's password is in flight and her sheet closed. Bob's sheet is open and his password is refused, said in the sheet. Alice's refusal then arrives → the sentence leaves Bob's sheet, because one state holds the refusal of one sheet. The list behind names both. Introduced: pre-existing. Fix size: one file | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 06: "a row, a card or a question whose subject can change while a write is in flight reads the send of that subject" | the changed source files, read in full | The two breaches are A06 and A09, counted there | PASS |
| B02 | Standards checklist, 05 and 09: no unnecessary text, a key names its screen and element | the two catalogues | `common.unread-offline` stands beside `common.unread` and is shorter than the sentence it replaces | PASS |
| B03 | Standards checklist, the other `reviewer` bullets | the changed source files, with `core-message-selection` printed | `KEY_BESIDE_THE_BUTTON` and the class changes are lookup records. `joinNamedFailure` is pure and in a `.core.ts` | PASS |
| B04 | Assertions are `as const` or `as unknown`, and no `any` | `grep -nw any` and `grep -nE '\bas (unknown\|[A-Z{])'` on the changed logic files and their tests | Four hits, the word « any » in test titles | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the three applications, core, and root tooling | `scripts/pre-push-passed.sh 3d3677712c970d9baa37c08e17a2fb16bd727ca9` printed `typecheck-borsouvertures typecheck-last-loop-lepin typecheck-pragma knip architecture-externals oxlint tests-borsouvertures tests-last-loop-lepin tests-pragma commitlint tooling` | 0 | PASS |
| C02 | the three applications, e2e | not run: no api/ or domain/ file changed | – | PASS |
| C03 | the changed tests of Last Loop | `pnpm exec vitest run --project core` on the 12 files around the change, 392 tests, run as the green side of the probes of category D | 0 | PASS |
| C04 | the walk of the screens | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose`, 4 files, 144 tests. Pre-push does not select them | 0 | PASS |
| C05 | the three applications | Each `*.utils.ts` has its `*.utils.test.ts` beside it, by a search of the three folders | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 22, the first item holds an unbroken name that keeps its own text, the next holds words | `it('stretches the named fields to their longest, the first item in one word that keeps its own text, the next in words')`, screen-walk.core.test.ts:202, `{ title: 'MySongAnticonstitutionnellemen', id: 'a 1' }` :216 | PASS |
| D02 | Row 22, each repaired screen holds the longest name | The walk itself, red on each of the six class fixes removed together, as A01 quotes. CI runs it | PASS |
| D03 | 9. A first reading lost with the connection says its sentence once | `it('names a lost connection')`, first-read-failure.test.tsx:270, `.toBe(english.common['unread-offline'])` :272. Red without the new key, with nine others | PASS |
| D04 | 9. A team already on screen is not said unknown on a later 404 | `it('keeps the team on screen, and does not say it unknown, once the server no longer finds it')`, failed-refresh.test.tsx:211, `expect(screen.queryByText(english.team['join-not-found'])).toBeNull()`. Red, alone, when the page ignores what was read | PASS |
| D05 | A refused cancellation opens on the name | `it('gives the undo back when it is refused, …')`, PunchPanel.test.tsx:262, `.toBe('Alice · No connection. Try again.')` :264. Red with `mark.label` | PASS |
| D06 | A password refused in a sheet joins the refusal on screen | `it('names both runners when a refund, then a new password, are refused')`, RegistrationsPanel.test.tsx:178, `.toMatch(/^Bob Petit, Alice Martin · /u)`. Red when the refusal replaces the alert. The reason they get is held by `joinRefusals` in send-refusal.core.test.ts:73 | PASS |
| D07 | A password refused in the « Mot de passe » segment joins it too | (none found) The case is A06, and one test goes with its fix | FAIL (blocking) |
| D08 | A sheet opened again shows no old refusal | `it('says inside the sheet that a new password was not set')`, RegistrationsPanel.test.tsx, `expect(screen.queryByRole('alert')).toBeNull()`. Red without `setSheetRefusal(null)` | PASS |
| D09 | A punch lost with the connection keeps its reason on the live page | `it('says once on the live page that a punch failed when its dialog closed before the answer')`, offline-writes.test.tsx:1005, `expect(await readAlert()).toBe(ALICE_NO_CONNECTION)`. Red without the new line | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | No. `git diff --stat` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |

## Blocking findings

- A06 — A password refused from the « Mot de passe » segment erases the refusal of a refund or a payment, so the organiser is no longer told it was not recorded.
- D07 — No test holds that case.

## Non-blocking findings

- A07 — The spec of the sends says each reason stands under its own name. The page gives one generic reason under both.
- A09 — A late refusal for one runner takes the refusal of another out of his open password sheet.

## Notes

- The probes ran in this worktree and every file was put back. The six class fixes were removed together, so A01 shows that each place is named, and not that each is named alone.
- Only the walks of the three changed applications were run. The other applications read the new unbroken names too, and their walks are CI's.
- Mutation was not run, because the session and CI run it.

## Verdict: FAIL
