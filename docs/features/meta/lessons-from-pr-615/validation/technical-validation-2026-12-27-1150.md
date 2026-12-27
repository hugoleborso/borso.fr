# Technical validation — The server names the current edition, and an unread number is never drawn

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, as the brief says
- Branch: claude/lessons-from-pr-615
- Base: 80fabddd2fb5f2d8b5c2c190682fe00bc6828f23
- Run at: 2026-12-27T10:29:45Z
- Round: 2, after [`technical-validation-2026-12-27-1135.md`](technical-validation-2026-12-27-1135.md)
- Reviewed: c0deabfd38b52525b4e33d6d74f656a296ee32ab
- Touched workspaces: @borso-app/banana-rush (site only)

This round reads `b3ccb0d9a0218233ea2de6c6263f9e3acf129551..c0deabfd38b52525b4e33d6d74f656a296ee32ab`, one commit. It changes the recap of the rounds, its core file, their two tests, and the third sentence of K7. It dismisses no finding. The other rows stand in the earlier reports of this folder. Last Loop, Mois des darons and Archipel have no file in this diff.

0 use cases of this diff routed to /visual-validation. K11 and K13 were routed by the 1135 report.

The probes ran in this worktree and were removed. `git status` was clean before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | K7, amended by `c0deabfd3` | "When they cannot be read, for want of a network included, it says so" | apps/banana-rush/site/src/lib/game-recap.core.ts:60 to 66, apps/banana-rush/site/src/components/organisms/RoundRecap.tsx:86 | `return query.status === 'error' \|\| query.isPaused ? 'failed' : 'waiting';` then `<ErrorNote code={reading === 'failed' ? 'unexpected-failure' : null} />` | PASS |
| A02 | K7 | « Ça charge… » until the rounds are read, « Aucun tour n'a été joué. » only once they are | RoundRecap.tsx:60 | `{ waiting: t('common.loading'), failed: null, read: t('recap.empty') }[reading]`. Probe: once the network returns, the page goes back to « Ça charge… » while the request runs, then to « Aucun tour n'a été joué. » when it answers an empty list, with no alert left | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, with no network the recap said « Ça charge… » and never that the rounds cannot be read | `c0deabfd3` game-recap.core.ts:65. Probe with the application's own `queryClient` and `onlineManager.setOnline(false)`: 0 request sent, one alert, « Quelque chose a glissé sur une peau de banane. », and no « Ça charge… » | PASS |
| R02 | D03, no test opened the recap with no network | `c0deabfd3` RoundRecap.test.tsx:41, `['the phone has no network', false],`, and line 43, `onlineManager.setOnline(isOnline);`. With `query.isPaused` taken out of the core function, this case fails, and so does one case of `game-recap.core.test.ts` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: the `reviewer` bullets | `RoundRecap.tsx` and `game-recap.core.ts` read in full, against the blueprint `core-decision` for the new function | No finding. The decision is pure and takes values alone. The three texts go through a lookup record, and the failure goes through `ErrorNote` | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` over the four changed code files | The one assertion is `as const` at game-recap.core.test.ts:151. The other matches are words in comments and test titles | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/banana-rush | `scripts/pre-push-passed.sh b3ccb0d9a0218233ea2de6c6263f9e3acf129551` printed `typecheck-banana-rush knip architecture-externals oxlint tests-banana-rush commitlint`, so the core run with coverage was not repeated | 0 | PASS |
| C02 | @borso-app/banana-rush | `pnpm exec vitest run RoundRecap game-recap.core --reporter=verbose` in `apps/banana-rush`, to name the feature's own files: `Test Files  2 passed (2)`, `Tests  26 passed (26)`, `RoundRecap.test.tsx` and `game-recap.core.test.ts` | 0 | PASS |
| C03 | @borso-app/banana-rush, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/archipel | not run: no file of theirs in this diff. The 1135 and 0930 reports hold their rows | - | PASS |
| C05 | @borso-app/banana-rush | the diff adds or changes no `*.utils.ts` | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | K7: a phone with no network is told that the rounds cannot be read | `says that the rounds cannot be read when the phone has no network` at RoundRecap.test.tsx:39 to 42, `expect(page.querySelector('[role=alert]')?.textContent).toContain('peau de banane');` | PASS |
| D02 | K7: a request that fails is said | `says that the rounds cannot be read when the server refuses`, the other case of the same test, with the same assertion | PASS |
| D03 | K7: loading until the rounds are read, and none played only once they are | `says that the rounds are loading until they are read, and only then that none was played` at RoundRecap.test.tsx:33, `expect(drawRecap(undefined)).not.toContain('Aucun tour');` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the fix write to a database or keep server state? | The one commit changes no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- The probes ran in jsdom on the real `RoundRecap` and the real `queryClient`, not in a browser.
- The case « the server refuses » rejects `fetch`, which is a request that never got an answer rather than a refusal by the server. Both end in the same `error` status, so the row holds.
- The visual report 1010 ends on FAIL. The 1135 report measured its three failing rows again and they pass, but no visual report records it. Will one be written on this revision?
- The question of the 1105 report is still open. A creation sent from « Nouvelle édition » while an edition exists stays on the emptied form. Does "the page shows that answer" in K1 mean that case too?

## Verdict: PASS
