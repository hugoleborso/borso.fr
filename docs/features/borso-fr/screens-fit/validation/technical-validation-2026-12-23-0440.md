# Technical validation — Every borso.fr screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 531661ff25f92b0051a4c8171234a68ff4f65b5d
- Run at: 2026-12-23T04:45:00+00:00
- Round: 2
- Reviewed: 87036bd76698db0b8043ac468d864c34342f53fd
- Touched workspaces: @borso-app/borso-fr

Continues [`technical-validation-2026-12-23-0330.md`](technical-validation-2026-12-23-0330.md). This round reads `git diff 531661ff2..HEAD -- apps/borso-fr`: 12 files, from commits `00b4f351d` and `31acaa877`. Rows A and D cover only the claims these files touch. 3 use cases touched by the fix are routed to /visual-validation; out of scope for this report. Paths are relative to `apps/borso-fr/site/src/` unless they start with `apps/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 4 | *The month* shows the twelve months without sliding | components/organisms/MonthFilmstrip.tsx | `grid grid-cols-4 gap-1 labours-stack:grid-cols-6 xl:grid-cols-12`, no `overflow` | PASS |
| A02 | Behaviour 4 | *The year* shows the project line and the score | components/organisms/LaboursHero.tsx | `{formatScore(score.completed)}` and `{t('twelve-labours.project.description')}` are kept | PASS |
| A03 | Behaviour 2 | *Close* stays 44 px high | apps/borso-fr/site/index.html, `#date-request-close` | The diff changes only the sentence above the button | PASS |
| A04 | Behaviour 1 | The panel keeps the height of the screen on a laptop | components/organisms/StudioRail.tsx:28 | `atelier-desk:h-svh` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | B03 | `00b4f351d` components/organisms/StudioRail.tsx:28, `atelier-desk:h-svh`. `CompositionStage.tsx` moves to `svh` too | PASS |
| R02 | B04 | Not changed, and no commit dismisses it. `<div className="flex h-svh w-full flex-col gap-3 …` at 12-travaux/App.tsx:46 and the `tabpanel` `div` at :63 are still in the page component | FAIL (non-blocking) |
| R03 | D03 | `00b4f351d` components/organisms/StudioRail.test.tsx:66. Red probe: with the title removed, "names the studio in its one heading" fails | PASS |
| R04 | D16 | `00b4f351d` 12-travaux/App.test.tsx:46-51. Red probes: the score, the three figures, the edition title and the project sentence, removed one at a time, each fail "keeps the score of the year on its own tab when the edition changes" | PASS |
| R05 | D17 | `00b4f351d` 12-travaux/App.test.tsx:62. Red probes: the note removed, then the proofs emptied, each fail "gives each challenge its note, its photos, its links and its figures" | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | No `any`, no assertion beyond `as const` and `as unknown` | `grep -nP` on `site/src` | One hit, `import * as Sentry`, which is no assertion | PASS |
| B03 | Types | `pnpm --filter @borso-app/borso-fr run typecheck` | exit 0. `innerRuleColor`, unread in round 1, is gone | PASS |
| B04 | Standards checklist, every other `reviewer` bullet | The changes to each source file read against the bullets | No new finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr exec vitest run --changed 531661ff25f92b0051a4c8171234a68ff4f65b5d --coverage --reporter=verbose --maxWorkers=2` | 0 | PASS, 6 files and 85 tests, coverage 100 %, with `12-travaux/App.test.tsx`, `StudioRail.test.tsx` and `labours-appearance.core.test.ts` |
| C02 | @borso-app/borso-fr | `scripts/mutate-changed.sh 531661ff25f92b0051a4c8171234a68ff4f65b5d apps/borso-fr` | 0 | PASS, 20 mutants killed, 0 survived |
| C03 | @borso-app/borso-fr | Each `*.utils.ts` has a sibling test (`find`) | 0 missing | PASS |
| C04 | @borso-app/borso-fr | e2e | - | not run: the app has no api/ or domain/ |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. The panel shows its title | "names the studio in its one heading" at components/organisms/StudioRail.test.tsx:66; `getByRole('heading', { level: 1 }).textContent).toContain(` | PASS |
| D02 | 4. *The year* shows the score, the edition and the project line | "keeps the score of the year on its own tab when the edition changes" at 12-travaux/App.test.tsx:37; line 46 ``toContain(`${formatScore(score.completed)}/${score.total}`)`` | PASS |
| D03 | 4. Notes, photos, links and figures stay reachable | "gives each challenge its note, its photos, its links and its figures" at 12-travaux/App.test.tsx:62; line 67 `toContain('7 / 14')` | PASS |
| D04 | 4. The twelve months show without sliding, in two rows below 1280 px | routed to /visual-validation | routed |
| D05 | 1. The studio fits at both sizes on `svh` | routed to /visual-validation | routed |
| D06 | 2. The date request shows its shorter sentence and a 44 px button | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None: a static site with no server | Any write or shared state? | The diff holds no `insert(`, `update(`, `delete(` or `fetch(`, and adds no state | PASS |

## Blocking findings

None.

## Non-blocking findings

- R02 — the page component of the twelve labours still owns two layout `div`s.

## Notes

- The spec is incomplete on what `31acaa877` removes from the screen: the line « L'année en douze chapitres », « Mois en focus · 05/2025 » and the credit « borso.fr · les 12 travaux », with their keys. It also shortens the sentence of the date request. Behaviour 3 lists the deleted keys and the texts, and names none of these. Should it?
- The test of *The year* reads the labels of the three figures, not their values. A probe that draws 0 for *Restants* leaves the 17 tests of the two files green. The code is right.
- `min-h-[100dvh]` remains on the two containers around the studio, at art/mondrian/App.tsx:82 and apps/borso-fr/site/art/mondrian/index.html:17, while what they hold is now sized on `svh`. Neither line is in this diff. Should they follow, for the reason given in `docs/standards/08-styling.md`?

## Verdict: PASS
