# Technical validation — Every Skull King screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 301eac75ab205272ce748dff3defb6710d911749
- Run at: 2026-12-23T17:34:22+00:00
- Round: 1
- Reviewed: 9330e4c54864dd865ced86a12261845fe1375d40
- Touched workspaces: @borso-app/skull-king, `site/` only

The diff is one commit on home. It edits one sentence of behaviour 1, lets the error and the name field share one place, and retouches the window's corners, its shadow and the focus outline of a player. Behaviours 2 to 10 are untouched by this diff and were not walked again. The claims of behaviour 1 that the diff does not touch were walked in the report of 17:12.

5 use cases routed to /visual-validation; out of scope for this report. Paths under A, B and D are relative to `apps/skull-king/site/src/`.

"Measured" means a local Vite server without its API, every `/api/` call aborted, signed out, in headless Chrome. The sizes were 375 x 550, 375 x 553, 375 x 667 and 1280 x 720, with 3 and 16 known players whose names have 15 characters.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | An error on « Jouer » takes the place of the name field | components/organisms/HomeScreen.tsx, `startGame` | `onError: () => { setIsNaming(false); }`, and the field is drawn under `{isNaming ? (`. Measured at 375 x 667: the field at 443 to 495 leaves, the error stands at 439 to 495 | PASS |
| A02 | 1 | « + » brings the field back | components/organisms/HomeScreen.tsx, `shownRejection` | `const shownRejection = isNaming ? null : readRejectionCode(createGame.error);`. Measured: the field returns and the error leaves | PASS |
| A03 | 1 | The field comes back with what was typed | components/organisms/HomeScreen.tsx, `nameForm` | `useForm({ defaultValues: { name: '' }, …` lives in `HomeScreen`, above the condition, and only `onSubmit` calls `formApi.reset()`. Measured: « Nouv » typed, « Jouer » refused, « + » tapped, the field reads « Nouv » | PASS |
| A04 | 1 | The page holds on a phone 550 px high | components/organisms/HomeScreen.tsx | `flex h-svh w-full max-w-lg flex-col gap-4 pt-14 pb-6`. Measured at 375 x 550 with 3 and 16 players: the page is 550 of 550 idle, naming, refused and naming again, and the code field ends at 526 | PASS |
| A05 | 1 | The name field does not move the buttons | components/organisms/HomeScreen.tsx | `<div className="flex min-h-35 flex-1 flex-col px-1.25">` takes the difference. Measured: « Jouer » stays at 394, 397, 511 and 564 in every state of each size | PASS |
| A06 | 1 | A row cut at the top or at the bottom goes into the shadow of the rim | styles/tokens.css:174 | `linear-gradient(180deg, rgb(0 0 0 / 0.9) 0, … transparent 12px)` and `linear-gradient(0deg, rgb(0 0 0 / 0.85) 0, … transparent 12px)`. The shadow now runs along the two edges and no longer darkens the corners | PASS |
| A07 | 1 | The four portraits of a row keep their 64 px at 375 px | components/organisms/HomeScreen.tsx | `px-1.25` outside and inside replaces `px-1.5` and `px-1`, so the same 20 px in all. Four columns share 329 px less 12 of gaps, 79 px each. The list does not overflow sideways, 339 of 339 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the three changed `.tsx` files | exit 0, nothing printed | PASS |
| B02 | No `any`, no assertion beyond `as const` and `as unknown` | `grep -nP` on the same files | no hit | PASS |
| B03 | Types | `pnpm --filter @borso-app/skull-king run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, every `reviewer` bullet | `HomeScreen.tsx`, `RosterMark.tsx` and `tokens.css` read in full, against `organism-form-of-closed-choices` and `molecule-presentational` | No finding. The page stays on `svh`, no text is added, the form stays on `useForm`, and no `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king | `pnpm --filter @borso-app/skull-king run test:core --changed 301eac75ab205272ce748dff3defb6710d911749 --coverage --reporter=verbose` | 0 | PASS, 1 file and 10 tests, `HomeScreen.test.tsx`. The coverage table is empty (0/0), because no gated file changed |
| C02 | @borso-app/skull-king | e2e | - | not run: no api/ or domain/ file changed |
| C03 | @borso-app/skull-king | `scripts/mutate-changed.sh 301eac75ab205272ce748dff3defb6710d911749 apps/skull-king` | 0 | PASS, it printed "no gated file or mutation setup changed", so nothing ran |
| C04 | @borso-app/skull-king | Each `*.utils.ts` has a sibling test (`find`) | 0 missing | PASS, three files and three tests |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. An error on « Jouer » takes the place of the name field | "gives the room under the window to the refusal or to the name field, never to both" at components/organisms/HomeScreen.test.tsx:72; line 82 `expect(readUnderWindow()).toEqual({ refusal: true, nameField: false })` | PASS |
| D02 | 1. « + » brings the field back, in place of the error | Same test; line 86 `expect(readUnderWindow()).toEqual({ refusal: false, nameField: true })`. Red probe: without `isNaming ? null :`, it fails | PASS |
| D03 | 1. The field comes back with what was typed | (none found). The test at line 72 types nothing. Failing case: with `nameForm.reset()` added to `onError`, « Nouv » typed, « Jouer » refused and « + » tapped gives an empty field, and all 10 tests of `HomeScreen.test.tsx` still pass. The code is right today (A03) | FAIL (blocking) |
| D04 | 1. The page holds on a phone 550 px high | routed to /visual-validation | routed |
| D05 | 1. The buttons do not move | routed to /visual-validation | routed |
| D06 | 1. A cut row goes into the shadow of the rim | routed to /visual-validation | routed |
| D07 | 1. The portraits are 64 px at 375 px | routed to /visual-validation | routed |
| D08 | 1. The brass rim, its bolts and its light, with the new corners | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git diff --stat` lists two components, one test, one stylesheet and the spec. No file under `api/` or `domain/`, and no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- D03 — No test asserts that the name typed before the error is still in the field when « + » brings it back. In the test at `HomeScreen.test.tsx:72`, type a name before « Jouer » and assert the value of the field after the second « + ».

## Non-blocking findings

None.

## Notes

- Should an old error come back once a player is named? With three players seated, « Jouer » refused, « + » tapped and a name confirmed, the error shows again although « Jouer » was not tapped a second time. Seen in the browser at every size and in a probe test. Before this commit the error never left, so this return is new. The spec does not say which is right.
- The focus outline of the first player was seen whole in the round corner, with three players at 375 x 667. The other sizes were captured but not looked at, and belong to /visual-validation.
- The signed-in home was not measured, because the server ran without its API.

## Verdict: FAIL
