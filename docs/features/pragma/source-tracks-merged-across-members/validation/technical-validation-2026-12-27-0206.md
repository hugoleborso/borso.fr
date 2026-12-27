# Technical validation — Two members change the source tracks of one song and both changes are kept

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/changes-merged-across-members (reviewed in the worktree `worktree-agent-ac3ecf0ac63fa198d`)
- Base: 3f4e19f5a096adaefd9ffc0129054cdfcfe1577c
- Run at: 2026-12-27T02:14:13Z
- Round: 1
- Reviewed: bb113ebf205d6204b6af23ac5ef5d8489668f5a4
- Touched workspaces: @borso-app/pragma

The verdict is PASS, with two non-blocking findings. Both new behaviours were
seen to fail here with their code switched off.

This is round 1 on the revision made since
[`technical-validation-2026-12-27-0106.md`](./technical-validation-2026-12-27-0106.md),
a round 2 that passed. It reads
`git diff 3f4e19f5a096adaefd9ffc0129054cdfcfe1577c...HEAD`, the `Reviewed:`
line of that report. The other rows of the spec stand in the two earlier
reports and are left out here. `git rev-list --merges` prints nothing above
the base.

The revision holds one fix commit, `bb113ebf2`, over five files of the app and
one line of the spec:

- The spec gains behaviour 22, a refused change sent again. Its code was read
  in the earlier round as scope the spec did not name (A05 there) and is
  unchanged. The revision adds the test.
- The bar of a refused change now measures its message beside the cross in
  every form (`RefusedChanges.tsx`, `cut-content.hook.ts`). The spec names no
  such behaviour, so it has no row in A and is a note that the spec is
  incomplete.

The spec is in the short form. 1 use case is routed to /visual-validation; out
of scope for this report: the bar takes one form at one width in a real
browser, which rests on two CSS classes no jsdom test reads (see Notes).

Two probes ran in the worktree and were undone, each file copied back from the
work folder. `git status --short` printed nothing after them. Logs are in the
work folder: `core.log`, `e2e.log`, `lint.log`, `typecheck.log`,
`probe-measure-red.log`, `probe-seen-red.log`, and `tw-probe.mjs`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 22 | A refused change sent again names what its author's phone shows when it is sent, in place of what they saw when they saved | apps/pragma/site/src/lib/band/band-changes.setup.ts:285, apps/pragma/site/src/lib/band/refused-changes.setup.ts:64, apps/pragma/site/src/lib/queries/change-request-body.core.ts:54 | `show: isRowless ? null : () => showRefusedAgain(opened.rowsByName, refused),` redraws the kept mutation on the row the phone holds: `rowsByName.get(mutation.collection)?.show({ ...mutation, modified });`. The body then reads that row as seen: `return { ...body, seen: pickFields(original, body) };`, sent by `updateTask` as `json: nameWhatWasSeen(sent, sent.changes)` (session-change-requests.queries.ts:99) | PASS |
| A02 | 22 | Sent again after a third member typed another value, it is refused with 409 and the stored value is left as it is | apps/pragma/api/src/tasks/tasks.repository.ts:102 | `refuseUnseenChange(seen, updates, (await findClaimedTaskWithin(executor, id)) ?? {});` runs before the `update(taskTable)` of :103, with `input.seen` passed at apps/pragma/api/src/tasks/tasks.service.ts:132 | PASS |
| A03 | 22 | Sent again from a phone that shows the third member's value, it is applied | same lines as A01 and A02 | The seen value is then the stored one, so `refuseUnseenChange` lets the `update` run. Seen applied in the e2e run of C02 (D03) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `RefusedChangeNotice.test.tsx`, `RefusedChanges.tsx`, `cut-content.hook.test.tsx`, `cut-content.hook.ts`, `test/two-members.test.ts` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE '\bas [A-Za-z<{\[]'` over the same five files | `grep -nw any` exits 1. Every `as` hit is `as const` or prose in a test title. `pnpm run typecheck` exits 0 | PASS |
| B03 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule, because a title can match while the test checks something else" | probe on the rule this revision's test was written for | `- A change a member sends again names what their phone holds then, so it is refused in turn when a third member changed the same field since.` `Held by: test/two-members.test.ts › refuses a change sent again over what a third member wrote since, and tells its author again` at apps/pragma/api/src/songs/INVARIANTS.md:123. With the change sent again made to name the row seen at save time, that test stays green and only the new task test fails (measured, `probe-seen-red.log`: `Tests 1 failed \| 11 passed`). The new test holds the rule and no `INVARIANTS.md` names it; Introduced: this branch, in `2dab8f126`, outside this revision's diff; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist: "`reviewer` checks that a test name states the behaviour and the condition" | read the two new tests of `RefusedChangeNotice.test.tsx` | `it('takes the form its width gives, whatever form it had before', …)` at apps/pragma/site/src/components/molecules/RefusedChangeNotice.test.tsx:293 and the test at :309 sit under `describe('about a deleted thing whose title is very long', …)` (:225), and show `{ ...REFUSAL, root: 'setlists', name, typedTexts: [] }`, a refused change of a thing that is not deleted. The printed name states a condition the test does not set up; Introduced: this branch, the test at :276 does the same; Fix size: one file | FAIL (non-blocking) |
| B05 | Standards checklist: "`reviewer` checks that a boolean name is not negated" and "that a comment documents something the code cannot say" | read `RefusedChanges.tsx` and `cut-content.hook.ts` in full | `const canBeWholeAbove = isAlone && !hasMoreToShow(first);` The revision adds no comment | PASS |
| B06 | Standards checklist: "`reviewer` checks that a prop set has not grown a family of booleans" and "that a set of more than two visual variants goes through `cva` or a lookup record" | read `RefusedChanges.tsx` in full | No prop is added. The bar has two forms, `isWholeAbove ? <RefusedChangeActions … /> : <Button …>` at :63 | PASS |
| B07 | Standards checklist: "`reviewer` checks that a size in the page's flow is built on `svh`, never `dvh`" | read `RefusedChanges.tsx` in full | The one `dvh` is `max-h-[40dvh]` at :22, unchanged, on the `absolute` list of a notice fixed over the page, the case the bullet allows | PASS |
| B08 | Standards checklist: "`reviewer` checks that the reason on a disable comment is a claim about that line which a reader can check" | `grep -n eslint-disable` over the five files | One, at RefusedChanges.tsx:22, unchanged and passed in the earlier round | PASS |
| B09 | Blueprints the files claim | `scripts/blueprint.sh show molecule-local-state`, `scripts/blueprint.sh show hook-external-store` | `RefusedChanges` keeps one open flag, `const [isUnfolded, setIsUnfolded] = useState(false);`, and takes the rest as props. `useIsContentCut` still reads through `useSyncExternalStore(subscribe, isElementCut)` and its `subscribe` returns its own cleanup. The mark is set and removed inside one snapshot: `element.toggleAttribute(MEASURED_ATTRIBUTE, true);` then `false` at cut-content.hook.ts:10 and :12 | PASS |
| B10 | The two new classes exist in the installed Tailwind | compiled with `tailwindcss` 4.3.0 from `apps/pragma` (`tw-probe.mjs`) | `.group-has-\[\[data-measured\]\]\:hidden { &:is(:where(.group):has(*:is([data-measured])) *) { display: none; } }` and the same for `block` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 3f4e19f5a096adaefd9ffc0129054cdfcfe1577c --coverage --reporter=verbose` | 0. 61 files, 1003 passed. Among the files named: `site/src/components/molecules/RefusedChangeNotice.test.tsx` and `site/src/components/molecules/cut-content.hook.test.tsx`, with the three new tests. The coverage table prints `Unknown% ( 0/0 )`, no changed file being one the gate names | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 3f4e19f5a096adaefd9ffc0129054cdfcfe1577c --reporter=verbose`, run because the revision changes the e2e file `test/two-members.test.ts`, though no `api/` or `domain/` file | 0. 1 file, `test/two-members.test.ts`, 12 passed | PASS |
| C03 | @borso-app/pragma | `pnpm run typecheck` in `apps/pragma` | 0 | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | `find apps/pragma -name '*.utils.ts'` lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 22. A refused change sent again names what the phone shows when it is sent, in place of what its author saw when they saved | `it('refuses a task title sent again over what a third member wrote since, then takes it once the phone drew that')` at apps/pragma/test/two-members.test.ts:475. The assertion that fails when the claim is false is `await waitFor(async () => expect(await readTitles()).toEqual(['Rent a truck']), …)` at :523. Seen to fail with the row seen at save time forced onto the change sent again (measured, `probe-seen-red.log`: `AssertionError: expected [ 'Hire a van' ] to deeply equal [ 'Rent a truck' ]`) | PASS |
| D02 | 22. Ada's title is refused over Bob's, her phone shows Bob's, Cleo types another: sent again, it is refused with 409 and the stored value is left as it is | same test. `expect(phone.refusals()[0]).toMatchObject({ status: 409, body: { error: 'change-conflict', fields: ['title'] } });` at :514, after `expect(phone.refusals().map(({ key }) => key)).not.toContain(firstKey)` at :510, and `expect(await readTitles()).toEqual(['Hire a van']);` at :518. The third member's write names what she saw and answers 200 (:506) | PASS |
| D03 | 22. Sent again from a phone that shows Cleo's value, it is applied | same test. `await expectTitleOnPhone('Hire a van');` at :519 sets the condition, then the assertion at :523 and `expect(phone.refusals()).toEqual([]);` at :526 | PASS |
| D04 | 6 and 18, the notice. The bar takes one form at one width | routed to /visual-validation | routed to /visual-validation |

The half of D04 a test can hold without a browser is held, and is not the
spec's: `it('takes the form its width gives, whatever form it had before')` at
RefusedChangeNotice.test.tsx:293, `it('keeps Show where the message is cut
beside the cross, whatever room it has beside Show')` at :309 and `it('says it
measures while it measures, so a style can put aside what a cut row draws
beside it')` at cut-content.hook.test.tsx:148. With the two `toggleAttribute`
lines removed the three fail, one of them on `Maximum update depth exceeded`,
and restored they pass (measured, `probe-measure-red.log`: `Tests 3 failed |
25 passed`).

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | No write path and no kept state in the revision | Does the diff write to a database or keep state | `git diff 3f4e19f5a096adaefd9ffc0129054cdfcfe1577c...HEAD --stat -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` over `RefusedChanges.tsx` and `cut-content.hook.ts` exits 1. The one module-level value added is the constant `const MEASURED_ATTRIBUTE = 'data-measured';` at cut-content.hook.ts:6. The write behind behaviour 22, `updateTaskWithin`, is unchanged and has its rows in the earlier reports | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B03 — the rule of `apps/pragma/api/src/songs/INVARIANTS.md:123` on a change sent again names a test that stays green when the change names the row seen at save time (measured). The new task test of `test/two-members.test.ts:475` is the one that holds it.
- B04 — the two new tests of the bar sit under `describe('about a deleted thing whose title is very long')` and show a refused change of a thing that is not deleted.

## Notes

- No row is UNVERIFIABLE.
- The spec does not name the bar's form. The fix commit decides that the message is always measured beside the cross. Does the spec take a behaviour for it, since behaviours 6 and 18 only say the notice names the thing?
- The jsdom tests of the bar read the mark and the stand-in in the DOM, never the classes. `group-has-[[data-measured]]:hidden` on Show (RefusedChanges.tsx:71) and `hidden … group-has-[[data-measured]]:block` on the stand-in (:20) can be dropped with the three tests still green (inferred from the stub at RefusedChangeNotice.test.tsx:239, which reads `[inert]` and `data-measured` only). The classes compile (B10). Is the width at which the form changes checked in a browser by /visual-validation?
- `data-measured` is written three times with no link between them: the constant of cut-content.hook.ts:6, the two class strings of RefusedChanges.tsx, and the stub of the test. Tailwind needs the literal in the class. No bullet of the checklist covers it.
- `useIsContentCut` now sets the mark on every element it measures, so `OneLineChoice` and `ReadableText` set it too. `grep -rn 'data-measured' apps packages` finds a style reading it in `RefusedChanges.tsx` only, so nothing else moves today. Would a `.group` ancestor of the notice that also holds one of those two hide Show during their measure? It would be put back before the next paint (inferred, not measured in a browser).
- A first probe passed another `original` through `redrawn.applyMutations` and changed nothing: TanStack DB keeps the first original of an update merged with an update (read in `@tanstack/db` `transactions.js`, "update + update → update (union changes, keep first original)"). The probe of D01 set it on the mutation itself.
- The coverage run prints no figure for this revision (C01). The two changed source files are a component and a hook, and the gate names neither (inferred from the `0/0`, not from reading `scripts/vitest-coverage-gate.ts`).

## Verdict: PASS
