# Technical validation — The server names the current edition, and an unread number is never drawn

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, as the brief says
- Branch: claude/lessons-from-pr-615
- Base: 80fabddd2fb5f2d8b5c2c190682fe00bc6828f23
- Run at: 2026-12-27T10:27:08Z
- Round: 1, on the revision made since round 2 of [`technical-validation-2026-12-27-1120.md`](technical-validation-2026-12-27-1120.md)
- Reviewed: b3ccb0d9a0218233ea2de6c6263f9e3acf129551
- Touched workspaces: @borso-app/banana-rush (site), @borso-app/last-loop-lepin (site), @borso-app/archipel (site, through the merge), and repository tooling in `scripts/browser/`

The revision is `f1b1e3069`, which amends K7, adds K13 and answers the visual report 1010, `a5d97eec3`, which records a report, and `b3ccb0d9a`, which merges `7b00ef8f7` of `main`. The range `80fabddd2..HEAD` also carries what `main` brought to Archipel. That is not reviewed here, only how its conflicts were resolved. The other rows stand in the earlier reports of this folder. No commit dismisses a finding. Mois des darons has no file in this revision.

2 use cases routed to /visual-validation (K11, K13); out of scope for category D. Their category A rows stay here.

The probes ran in this worktree and were removed. `git status` was clean before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | K7, amended | « Ça charge… » while the rounds are read, « Aucun tour n'a été joué. » only once they are | apps/banana-rush/site/src/components/organisms/RoundRecap.tsx:58 to 62 | `pending: t('common.loading'), error: null, success: t('recap.empty'),` indexed by `roundsQuery.status` | PASS |
| A02 | K7, amended | "When they cannot be read, it says so", for a request that fails | RoundRecap.tsx:88 | `<ErrorNote code={roundsQuery.isLoadingError ? 'unexpected-failure' : null} />`. With the application's own `queryClient` and a `fetch` that rejects, the recap sends 2 requests, then reads « Quelque chose a glissé sur une peau de banane. », without « Ça charge… » | PASS |
| A03 | K7, amended | "When they cannot be read, it says so", for a phone with no network | RoundRecap.tsx:58 to 62 and 88, apps/banana-rush/site/src/lib/query-client.setup.ts:7 | `queries: { staleTime: GAME_STATE_STALE_TIME_MS, retry: 1 }` leaves reads in the default network mode, so an offline read is paused with the status `pending`. Failing case: the game is finished and on the screen, the phone loses its network, the player opens the recap for the first time. Probe with the application's own `queryClient` and `onlineManager.setOnline(false)`: after 4 s, 0 request sent, the page reads « Ça charge… », and there is no alert. It stays so until the network returns, when the read starts. Introduced: the paused read is pre-existing, and the sentence it breaks was added by `f1b1e3069`. Fix size: one file | FAIL (blocking) |
| A04 | K13 | "The name of a started or finished edition stays inside its card, whatever its 120 letters" | apps/last-loop-lepin/site/src/components/organisms/StartedEditionCard.tsx:61 | `className="min-w-0 break-words font-mono tabular-nums text-ink-3"`. Measured in a browser with a name of 120 W. At 375 px the card goes from 12 to 363 px and the name from 30 to 345 px. `screens.ts` prints `the page does not scroll` on the four sizes that must fit, for a live and for a finished edition. This answers row D1 of the visual report | PASS |
| A05 | K11 | A covered control in a box that could scroll and does not is named | scripts/browser/screens.ts:17 | `element.scrollHeight > element.clientHeight + 1 && /auto\|scroll/.test(…)`. A bar over a third of « Create » on Archipel's home, whose `<main>` has `overflow-y: auto` and 720 px of content in 720 px, prints `"Create" is partly hidden, 338 to 394 px` at 375x553 and names it on the three other sizes that must fit. With no bar it prints nothing. This answers row 25 of the visual report | PASS |
| A06 | K11 | An input nobody sees is not named | scripts/browser/screens.ts:18 | `control.closest('[aria-hidden=true]') === null`. On the edit form of Last Loop, both `datetime-local` inputs are under `aria-hidden=true`, and the script names nothing on the four sizes. This answers row 26 of the visual report | PASS |
| A07 | K10, removed; inventory row 09 | This sweep dropped its own `show()`, and the one of `main` waits for the revision, then for the movements | apps/archipel/browser/browser-table.test-utils.ts, `show` in `openTable` | ``await page.locator(`[data-revision="${next.revision}"]`).waitFor();`` then `await waitUntilStill(page);`. `git diff 7b00ef8f7..HEAD -- apps/archipel` lists only `CreateSeatsScreen.tsx` and `HomeScreen.tsx`, so both browser helpers are the files of `main`. No `waitForTimeout` is left in `apps/archipel/browser` | PASS |
| A08 | K6 | The merge keeps both sides of `HomeScreen.tsx`, and the rule still passes on every site | apps/archipel/site/src/components/organisms/HomeScreen.tsx:36 to 45 | `const ownColour = signedInPlayer.data?.colour ?? 'none';` under its reason, then `useSeaShore({` from `main`. `pnpm exec oxlint apps/*/site` exits 0 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: the `reviewer` bullets | `RoundRecap.tsx`, `StartedEditionCard.tsx` and the merged `HomeScreen.tsx` read in full | No finding. The three texts of the recap go through a lookup record, as `08-styling.md` asks. The failure goes through `ErrorNote`, whose blueprint says to use it wherever a failure reaches a screen. The two reasons on the disabled lines of `HomeScreen.tsx` can be checked | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` over the four code files of `f1b1e3069` and `HomeScreen.tsx` | Only `as const` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | all | `scripts/pre-push-passed.sh 80fabddd2fb5f2d8b5c2c190682fe00bc6828f23` printed no gate, so the runs below were made here | 1 | PASS |
| C02 | @borso-app/banana-rush | `pnpm --filter @borso-app/banana-rush run test:core --changed 80fabddd2fb5f2d8b5c2c190682fe00bc6828f23 --coverage --reporter=verbose`: `Test Files  3 passed (3)`, `Tests  17 passed (17)`, `RoundRecap.test.tsx` among them | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 80fabddd2fb5f2d8b5c2c190682fe00bc6828f23 --coverage --reporter=verbose`: `Test Files  5 passed (5)`, `Tests  209 passed (209)`, `screens-fit.test.tsx` among them | 0 | PASS |
| C04 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --coverage`, whole because the merge moves its fonts in `pnpm-lock.yaml`: `Test Files  368 passed (368)`, `Tests  3850 passed (3850)` | 0 | PASS |
| C05 | @borso-app/banana-rush, @borso-app/last-loop-lepin, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C06 | @borso-app/archipel, e2e | not run: the branch changes no api/ or domain/ file of Archipel. Those in the range came from `main` | - | PASS |
| C07 | @borso-app/banana-rush, @borso-app/last-loop-lepin, @borso-app/archipel | `pnpm --filter <pkg> run typecheck`, each | 0 | PASS |
| C08 | repository tooling | no test names `screens.ts`. K11 is routed, and A05 and A06 ran the script | - | PASS |
| C09 | @borso-app/mois-des-darons | not run: no file of it in this revision. The 0930 report holds its rows | - | PASS |
| C10 | the touched workspaces | the revision adds or changes no `*.utils.ts` of its own | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | K7: loading until the rounds are read, and none played only once they are | `says that the rounds are loading until they are read, and only then that none was played` at apps/banana-rush/site/src/components/organisms/RoundRecap.test.tsx:32, `expect(drawRecap(undefined)).not.toContain('Aucun tour');` at line 34 | PASS |
| D02 | K7: a request that fails is said | `says that the rounds could not be read, in place of a loading that never ends` at RoundRecap.test.tsx:38, `expect(page.querySelector('[role=alert]')?.textContent).toContain('peau de banane');` at line 57. It fails with the loading words and no alert put back | PASS |
| D03 | K7: a phone with no network is told that the rounds cannot be read | (none found). The test above rejects `fetch` while the query client is online, and the case fails, as A03 shows | FAIL (blocking) |
| D04 | K11 | routed to /visual-validation | routed to /visual-validation |
| D05 | K13 | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep server state? | `git log --first-parent --no-merges --name-only` over the range lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |

## Blocking findings

- A03 — with no network, the recap of Banana Rush says « Ça charge… » while no request is sent, and never says that the rounds cannot be read
- D03 — no test opens the recap with no network

## Non-blocking findings

- none

## Notes

- A03 and D03 have one cause. The probe ran in jsdom on the real `RoundRecap` and the real `queryClient`, not in a browser. If the operator means « Ça charge… » to cover a phone waiting for its network, the third sentence of K7 has to say so, and both rows fall.
- The visual report 1010 ends on FAIL. A04, A05 and A06 measured its three failing rows again and they pass, but no visual report records it. Will one be written on this revision?
- The question of the 1105 report is still open. A creation sent from « Nouvelle édition » while an edition exists stays on the emptied form. Does "the page shows that answer" in K1 mean that case too?

## Verdict: FAIL
