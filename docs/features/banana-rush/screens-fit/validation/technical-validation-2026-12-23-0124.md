# Technical validation — Banana Rush says nothing twice

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T01:27:59Z
- Round: 1
- Reviewed: 701e02038f70faed14ac8db416128dc507685c61
- Touched workspaces: @borso-app/banana-rush (the only one this report reviews)

**What this report covers.** The eight files under `apps/banana-rush/`, all from commit `1c3b41fd3`. The same base also carries Skull King, Talos and repository tooling (`lint-rules/`, `scripts/`, hooks, CI, standards). The Banana Rush spec names none of them, so their code was **not reviewed here**. A PASS below says nothing about them. See Notes.

The two *Video path* walks (« Comment on joue » then « Retour », and « Récap » then « Retour aux scores ») are browser claims. 2 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | The line under « Banana Rush » is deleted | apps/banana-rush/site/src/routes/HomePage.tsx:66 | Diff removes `<p className="mt-1 text-base font-bold text-ink-soft">{t('tagline')}</p>`; `<h1 …>{t('appName')}</h1>` is now followed by `</section>` | PASS |
| A02 | Behaviour 1 | Key `tagline` deleted in both languages | apps/banana-rush/site/src/i18n/fr.json:2, en.json:2 | `"appName": "Banana Rush",` is followed by `"common": {` in both; `grep -rnE 'tagline'` finds nothing left in the app | PASS |
| A03 | Behaviour 2 | « Partie terminée » is deleted | apps/banana-rush/site/src/components/organisms/FinalScoreboard.tsx:34 | Diff removes the `<p>` holding `{t('final.title')}`; the section now opens on the row of monkeys | PASS |
| A04 | Behaviour 2 | Key `final.title` deleted in both languages | apps/banana-rush/site/src/i18n/fr.json:96, en.json:96 | `"final": {` is followed by `"winner": …` in both; no reader of the key is left | PASS |
| A05 | Behaviour 2 | The monkey and the sentence that names the winner stay | apps/banana-rush/site/src/components/organisms/FinalScoreboard.tsx:36, :45 | `{winners.map((winner) => (<MonkeyFace …` and `soleWinner === undefined ? t('final.winners') : t('final.winner', { nickname: soleWinner.nickname })` | PASS |
| A06 | Goal | No layout, API, data or action changes | apps/banana-rush/site/src/components/organisms/AppShell.tsx:19, :35 | No API, domain or schema file changed. The header gained `min-h-11` and `min-w-11`. Measured at 375 x 667, with and without them: header 375 x 56 and `main` at y 56 both ways, FR button 44.0 px wide instead of 43.2 | PASS |
| A07 | Product choices | « On attend les autres singes… » and « Copier le lien » stay | apps/banana-rush/site/src/i18n/fr.json:61, :74 | `"waiting": "On attend les autres singes…"` and `"shareLink": "Copier le lien"` are present; no file drawing them is in the diff | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the six changed `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep on the same files | One hit, `as const` at apps/banana-rush/site/src/routes/HomePage.tsx:13 | PASS |
| B03 | Typecheck | `pnpm --filter @borso-app/banana-rush run typecheck` | no error printed | PASS |
| B04 | No changed text over 80 characters | `pnpm exec tsx scripts/pr/check-copy-length.ts 95a0b8cc788213457d6e43ba4cf61ee678ee83bc` | exit 0 | PASS |
| B05 | Standards checklist: "a submit button disabled until the form is complete has a line beside it saying what is missing" | HomePage.tsx read in full | `disabled={!canJoin}` on « Rejoindre », with no line beside it, at apps/banana-rush/site/src/routes/HomePage.tsx:99; Introduced: pre-existing; Fix size: one file | FAIL (non-blocking) |
| B06 | Standards checklist: "a route composes organisms and owns no layout primitive" | HomePage.tsx read in full | `<div className="flex min-h-0 flex-1 flex-col justify-center gap-4">` and the join form are written in the route, apps/banana-rush/site/src/routes/HomePage.tsx:55; Introduced: pre-existing; Fix size: one file | FAIL (non-blocking) |
| B07 | Standards checklist: "a test name states the behaviour and the condition" | the three new test files read in full | `starts with the sentence that names the winner, under their monkey` asserts only `textContent`, never the monkey, at apps/banana-rush/site/src/components/organisms/FinalScoreboard.test.tsx:49; Introduced: this branch; Fix size: one line, shared with D04 | FAIL (non-blocking) |
| B08 | Other `reviewer` bullets | AppShell.tsx, FinalScoreboard.tsx and HomePage.tsx read in full | no other finding; no `VOCABULARY.md` or `INVARIANTS.md` of the app changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/banana-rush | `pnpm --filter @borso-app/banana-rush exec vitest run --project core --changed 95a0b8cc788213457d6e43ba4cf61ee678ee83bc --coverage --reporter=verbose`: 5 files, 13 tests, including `HomePage.test.tsx`, `FinalScoreboard.test.tsx` and `AppShell.test.tsx` | 0 | PASS |
| C02 | @borso-app/banana-rush | e2e not run: no api/ or domain/ file changed | - | PASS |
| C03 | @borso-app/banana-rush | mutation not run: no `.core`, `.utils` or `.adapter` file of the app changed | - | PASS |
| C04 | @borso-app/banana-rush | Each of the six `*.utils.ts` has a sibling `*.utils.test.ts` (`find`) | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Home goes from the name to the buttons, no line between | `it('goes from the name of the game straight to its buttons')` at apps/banana-rush/site/src/routes/HomePage.test.tsx:12; `expect(intro?.textContent).toBe('Banana Rush')` and `expect(intro?.nextElementSibling?.tagName).toBe('BUTTON')` | PASS |
| D02 | The end starts with the winner, « Partie terminée » gone, one winner | `it('starts with the sentence that names the winner, under their monkey')` at apps/banana-rush/site/src/components/organisms/FinalScoreboard.test.tsx:49; `expect(readWinnerPanel(['p1'])).toBe('Hugo gagne la partie')` | PASS |
| D03 | The same with a tie | `it('says only that the top is tied when two players win')` at apps/banana-rush/site/src/components/organisms/FinalScoreboard.test.tsx:53; `expect(readWinnerPanel(['p1', 'p2'])).toBe('Égalité au sommet')` | PASS |
| D04 | The monkey of the winner stays | None. Red probe: with the whole `winners.map(… <MonkeyFace …)` block deleted from FinalScoreboard.tsx, both tests still pass (exit 0). The code is right today, so nothing broken ships. Fix: also expect one `[role="img"]` in the section, named `chimp` | FAIL (non-blocking) |
| D05 | Both keys gone in both languages | **structural:** the keys are absent from fr.json and en.json, and no code reads them (A02, A04) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git diff <base>...HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing, and the app's diff touches only `site/` markup, catalogues and tests | PASS |

## Blocking findings

None.

## Non-blocking findings

- D04, B07 — No test sees the winner's monkey, though a test title says it does. One assertion fixes both.
- B05 — « Rejoindre » is disabled with no line saying what is missing (pre-existing).
- B06 — `HomePage` owns its layout and its join form instead of composing organisms (pre-existing).

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- **Not reviewed: the rest of the base range.** Skull King and Talos have their own `screens-fit` specs and need their own reports. The tooling commits (`6946498f7`, `0435106cc`, `120a93d88`, `16a93e200`) and the scan change in the docs commit `ec6646425` match no spec I was given. For those I only ran five of their test files (`screen-fits.core`, `copy-length.core`, `weak-points.core`, `lint-configuration.core`, `no-vertical-scroll-container`), 95 tests, exit 0. Who reviews that code?
- The spec is incomplete. It says it only deletes two texts, and the branch also sizes the header link and the language buttons to 44 px, with a test. The commit title names it. Should the spec carry that third behaviour?
- Home draws « Banana Rush » twice, in the header and in the title. It is older than this branch and the spec calls the other texts of the app conforming. Does the title of the spec, "says nothing twice", mean to keep both?
- `aria-expanded={areRulesOpen}` on « Comment on joue » is always `false` when drawn, because the open state replaces the page. It is older than this branch. Is the attribute still wanted?

## Verdict: PASS
