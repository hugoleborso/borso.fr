# Technical validation — The server names the current edition, and an unread number is never drawn

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, as the brief says
- Branch: claude/lessons-from-pr-615
- Base: d95fe796e68c90eecbf48c689f0955e9a83d67ff
- Run at: 2026-12-27T09:58:33Z
- Round: 2, after [`technical-validation-2026-12-27-1005.md`](technical-validation-2026-12-27-1005.md)
- Reviewed: 8b81aa5b574734fb0ef8f0d261c99b1c07c3d204
- Touched workspaces: none; repository tooling in `scripts/browser/`

This round reads only `git diff 00ca0c8d6510986183f24ebc43fb190555b04244..HEAD`, one commit, `8b81aa5b5`. Its only code file is `scripts/browser/screens.ts`. The other rows stand in the reports 0930, 0944 and 1005. Last Loop, Banana Rush, Mois des darons and Archipel have no file in this diff.

1 use case routed to /visual-validation (K11); out of scope for category D. Its category A rows stay here.

The probes named below ran in this worktree and were removed. `git status` was clean afterwards, before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | K11 | A control covered at a side, a corner or an edge is named | scripts/browser/screens.ts:28 | `const points = [left + 3, left + width / 4, …].flatMap((x) => [top + 3, top + height / 2, bottom - 3].map((y) => [x, y]));`. Nine covered controls on one page, square, with a 12 px radius, pill and round, are all named on the four sizes that must fit | PASS |
| A02 | K11 | A free control with four equal corners is not named | scripts/browser/screens.ts:23-27 | `return intoX > 0 && intoY > 0 && Math.hypot(intoX, intoY) > 0.95;`. Ten free controls outside their parent's box print nothing on the same four sizes: circles of 24, 44 and 56 px, pills of 70 and 343 px, radii of 0, 4 and 12 px, an ellipse, and `calc(infinity * 1px)` | PASS |
| A03 | K11 | A free control whose corners differ is not named | scripts/browser/screens.ts:21 | `const radius = getComputedStyle(control).borderTopLeftRadius;` stands for the four corners. Failing case, run at 375x553: a free 120x48 button with `border-radius: 0 24px 24px 0`, outside its parent's box over a page, prints `"rightRound" is partly hidden, 10 to 58 px`. A grep of the sites for one-sided radius classes showed no such button outside its parent's box. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05, a control covered at a corner is no longer named | `8b81aa5b5` scripts/browser/screens.ts:28. Both cases of 1005 are named again on the four sizes: the 343x48 button with 92x22 px of its bottom right covered, and the 200x60 button with 90x25 px of its bottom left covered. The free 56 px round button of A04 still prints nothing | PASS |
| R02 | Note on A01, dismissed by `8b81aa5b5`: "no write was refused there, and the page reads again only when the network comes back" | The first half holds. The second does not. The page also reads again when it opens: `useCurrentEdition` sets no `staleTime` (editions.ts:46), and `query-client.setup.ts:14` turns off only `refetchOnWindowFocus`. `NavigationBar.tsx:116` has already cached the answer, so the form shows from the old answer while the new read runs. Failing case, reproduced on the real `App` and `queryClient` with a stubbed `fetch`: the site is open on `/confidentialite` with no edition, another organiser creates `lepin-2027`, this organiser opens `/admin`, then « Configuration », and types the name "Mine" before the read answers. Once it answers, the name field reads "Theirs". Under « Nouvelle édition » it reads "Last Loop Lépin", so "Mine" is lost. No `online` event fired. Introduced: not established; Fix size: one file, or the reason alone | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: the `reviewer` bullets | files of the diff | No source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` changed | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nw any scripts/browser/screens.ts`, and the diff read | `grep` prints nothing, and the diff adds no assertion | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | repository tooling | `scripts/pre-push-passed.sh 00ca0c8d6510986183f24ebc43fb190555b04244` printed `knip oxlint commitlint tooling`. I found no test that runs `HIDDEN_CONTROLS`; K11 is routed | 0 | PASS |
| C02 | @borso-app/last-loop-lepin, @borso-app/banana-rush, @borso-app/mois-des-darons, @borso-app/archipel | not run: no file of theirs in this diff. The earlier reports hold their rows | - | PASS |
| C03 | the four apps, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | all | the diff adds or changes no `*.utils.ts` | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | K11 | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep server state? | The diff over the range lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |

## Blocking findings

- R02 — the reason that dismisses the creation form question is false: the page also reads again when it opens, and what was typed is lost with no network cut

## Non-blocking findings

- A03 — `screens.ts` reads the top left radius for the four corners, and calls a free button rounded on its right side alone partly hidden

## Notes

- R02 was a question in 1005, not a finding row. It has a row here because the commit message dismisses it with a reason that can be checked.
- R02: K3 speaks of a refused write, and none was refused here, so this is a false reason and not a breach of K3. Should the form keep what was typed as soon as something is typed, or should the dismissal be written again with the read at the opening of the page named? The window lasts as long as that read, so it is wider on a slow network.

## Verdict: FAIL
