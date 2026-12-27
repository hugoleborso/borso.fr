# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 91418ce32a1183ea1b331d006ced0f87869ae16c
- Run at: 2026-12-27T19:04:46Z
- Round: 1
- Reviewed: cc712c2d74e6916f75265c5bbd2e98a94d75884c
- Touched workspaces: root tooling (`scripts/screens`), @borso-app/last-loop-lepin, @borso-app/talos, @borso-app/borso-fr, @borso-app/pragma, @borso-app/borsouvertures

This is round 1 on the revision made since [the last report](technical-validation-2026-12-27-1727.md), which passed. It reads `d7b1beda7`, `06d3d8fab`, `4ef247d0a` and `cc712c2d7`. The merge `c118d5cb5` had no conflict to resolve, and the files it brought from main are not reviewed here. The other rows of the spec stand in the earlier reports. No commit dismisses a finding of the last report. Its one non-blocking finding is fixed, see A01.

0 use cases routed to /visual-validation; out of scope for this report. "CI" below is run 52152602427 on the reviewed commit, read job by job. "Old" is the code without the change, put back in this worktree for the run, then removed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 12, and A06 of the last report | The live look no longer names a free link whose long text is shortened | scripts/screens/hidden-controls-script.ts:13-16 | `const [left, top] = [Math.max(own.left, text.left), Math.max(own.top, text.top)];` The range of the text is cut to the box of the control. The test of D02 is red on the old code. | PASS |
| A02 | Behaviour 9 | "a font loaded from another site" is a defect | scripts/screens/walk-screens.ts, `openVisit` | `if (!isOfThePage && /^(?:font\|stylesheet)$/u.test(request.resourceType()))` pushes `loads its … from …, which the walk blocks` | PASS |
| A03 | ADR-2026-12-27T1813, Decision | The three sites ship their fonts from `@fontsource` | apps/last-loop-lepin/site/src/main.tsx:1-14, apps/talos/site/src/main.tsx:2-9, apps/borso-fr/site/src/main.tsx:2-3, apps/borso-fr/site/src/12-travaux/main.tsx:2-6 | The imports cover each family, weight and italic of the removed Google links. No page or stylesheet under `apps/*/site` names `fonts.googleapis.com` any more. | PASS |
| A04 | ADR criterion "Does it change the app for its users" | The shipped fonts draw as Google's do | the same imports | **Run:** one line of text at 40 px in the 29 weights and styles, once in the file Google serves today and once in the shipped file. Width and height are equal in all 29, with a difference of 0.00 px. | PASS |
| A05 | ADR consequence | The privacy page of Last Loop no longer names Google for fonts | apps/last-loop-lepin/site/src/i18n/fr.json:855, en.json:855 | `Ton navigateur contacte aussi Google pour la connexion, l'IGN pour les fonds de carte` | PASS |
| A06 | ADR consequence | The service worker of Talos keeps the fonts of the site through its asset cache | apps/talos/site/public/sw.js, `isFingerprintedAssetPath` and `activate` | `pathname.startsWith('/assets/')` goes to `cacheFirst`, and `![SHELL_CACHE, DATA_CACHE].includes(key)` deletes the old font cache | PASS |
| A07 | `cc712c2d7`, "gives each system font one file" | The walk draws each system font name of the apps in one Liberation file | scripts/screens/fonts.conf, scripts/screens/walk-screens.ts, `walkScreens` | `env: { ...process.env, FONTCONFIG_FILE: SYSTEM_FONTS }`. **Run**, asking Chromium which font it draws: `system-ui` gives Inter by default here and Liberation Sans with the file, and `ui-monospace` gives DejaVu Sans Mono, then Liberation Mono. A character Liberation lacks is not held, see Notes. | PASS |
| A08 | `cc712c2d7`, "three layouts with no room to spare" | The three layouts CI named have room | TrainingSummary.tsx:118, ConcertRegistrationsCard.tsx:182-191, SongChartCard.tsx:147 | CI run 52149585853, on `4ef247d0a`, named `covered: text "10/10"`, `squeezed field: input "Prénom ou email" … 122 px in 120 px` and `covered: textarea "{title: Afterglow}…`. On the reviewed commit CI names none. With the old layouts and the new fonts, the command names none here either, so the font file alone would have been enough on this machine. | PASS |
| A09 | Behaviour 14, "every walk is clean" | On the new fonts and the new measure | the nine applications | Run here, build included, exit 0: last-loop-lepin (3744 measures), talos (2856), borso-fr (282), borsouvertures (3498) and pragma (7038), each `no defect`. I stopped before skull-king, archipel, banana-rush and mois-des-darons. In CI all 14 `screens` jobs, which cover the nine applications, succeeded. | PASS |
| A10 | Behaviour 13, "Each run ends inside the five minutes" | Each `screens` job on a CI runner | .github/workflows/ci.yml, job `screens` | The longest job of the run, `talos 1/1`, took 4 min 22 s, installs included. | PASS |
| A11 | ADR, Context, Decision and Consequences | The facts of the ADR are true | docs/adr/2026-12-27T1813-sites-ship-their-fonts-from-fontsource.md:1, 10, 22, 29, 43 | `11 packages join the lockfile`: the lockfile gains 10, because Cormorant Garamond was already there for borso.fr. `Five other sites already ship their fonts from @fontsource`: four do, archipel, banana-rush, mois-des-darons and pragma. Borsouvertures ships its own files from `site/src/styles/fonts/`, so `Every site ships its fonts from @fontsource` is false for it, and for Skull King. What breaks: a reader looks for a package Borsouvertures does not have. Introduced: this branch. Fix size: one file. | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | The changed source files of the branch's own commits read against each `reviewer` bullet. No `VOCABULARY.md` or `INVARIANTS.md` changed in them. | no finding apart from B02 | PASS |
| B02 | Standards checklist, 13: "a library the diff adds has an ADR that shows each row of the threshold" | The ADR against the eight rows | The ADR gives the version age, the licence and the range of downloads. It has no row for maintained, source, install script and vulnerabilities (docs/adr/2026-12-27T1813-sites-ship-their-fonts-from-fontsource.md:31, 43). I read the rows myself and the 11 packages pass: published on 2026-12-06 or 2026-12-12, last release this month, public repository `fontsource/font-files`, OFL-1.1, no install script, no dependency of their own. Introduced: this branch. Fix size: one file. | FAIL (non-blocking) |
| B03 | No type assertion beyond `as const` and `as unknown`, no `any` | read in the diff, and type-aware lint | none added | PASS |
| B04 | Lint, types, format, unused code, catalog | `oxlint --type-aware` and `oxfmt --check` on the changed folders, `typecheck:tooling`, `typecheck` of the five applications, `knip`, `check-dependency-catalog.ts` | exit 0 for each | PASS |

## C. Tests pass

`<base>` is `91418ce32a1183ea1b331d006ced0f87869ae16c`. `scripts/pre-push-passed.sh <base>` printed no gate, so nothing was skipped on its account.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 4 files, 101 tests | PASS |
| C02 | @borso-app/last-loop-lepin, whole because the lockfile moved | `pnpm --filter @borso-app/last-loop-lepin run test:core --coverage --reporter=verbose` | 0, 170 files, 2278 tests | PASS |
| C03 | @borso-app/talos, whole because the lockfile moved | `pnpm --filter @borso-app/talos run test:core --coverage --reporter=verbose` | 0, 217 files, 1922 tests, `service-worker.test.ts` among them | PASS |
| C04 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr run test:core --changed <base> --coverage --reporter=verbose` | 0, 2 files, 13 tests | PASS |
| C05 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` | 0, 20 files, 644 tests | PASS |
| C06 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --changed <base> --coverage --reporter=verbose` | 0, 31 files, 157 tests | PASS |
| C07 | e2e | not run: no api/ or domain/ file changed in the branch's own commits. Those in the diff came from main with the merge. | n/a | PASS |
| C08 | `*.utils.ts` | The branch's own commits add none. They add one case to `typed-count.utils.test.ts`, which passes. | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 9: a font of another site is a defect | `says a screen did not open for a font of another site, and shoots it` at scripts/screens/walk-screens.browser.test.ts:84, ``expect(faults).toEqual([`did not open: ${fault}`])`` at :91. Red without the listener. It asks a stylesheet; a font file goes through the same line. | PASS |
| D02 | 12: a shortened link is judged inside its own box | `says nothing for a free link whose long text is shortened, beside another element` at scripts/screens/hidden-controls-script.browser.test.ts:54, `expect(await read(html)).toBe('')`. Red on the old code. | PASS |
| D03 | ADR: a font of the site survives offline in Talos | `keeps a font of the site after the first load, so the type survives offline` at apps/talos/site/src/sw/service-worker.test.ts:161, `expect(fetchStub).toHaveBeenCalledOnce()`. Red without the `/assets/` rule. | PASS |
| D04 | ADR: the Google font cache goes | `deletes the caches of an earlier version on activate, the one of the Google fonts included` at apps/talos/site/src/sw/service-worker.test.ts:47, `expect([...worker.caches.namedCaches.keys()]).toEqual([SHELL_CACHE, DATA_CACHE])`. Red when the cache is kept. | PASS |
| D05 | 4: an accent drawn too high is cut, on any machine | `names cut for an accent its own font draws too high, on a page that lines its figures up` at scripts/screens/layout-scan.browser.test.ts:149, now in the Newsreader file of the repository. It passes here and in the CI job `screens-measure`. | PASS |
| D06 | 9: each machine measures the same fonts | **structural:** `FONTCONFIG_FILE: SYSTEM_FONTS` in `walkScreens`, and the sites ship their files. The same commit is clean here and on the CI runners, see A09. | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Do the branch's commits write to a database or keep server state? | `git diff c118d5cb5..HEAD --name-only` lists sites, `scripts/screens/`, documents and manifests. No service, repository or controller. | PASS |

## Blocking findings

None.

## Non-blocking findings

- A11 — the ADR counts 11 new packages where the lockfile gains 10, and five sites on `@fontsource` where there are four. Its decision says every site, and Borsouvertures and Skull King ship their own files.
- B02 — the ADR leaves out four rows of the library threshold. The packages pass them.

## Notes

- Does a character that Liberation lacks still depend on the machine? With `fonts.conf`, Chromium draws "♞" in FreeSerif here, a font that a runner may not have. `docs/standards/10-testing.md` says the file "gives each system font one file on every machine", which holds for the font names and not for such a character. No defect comes from it today, since the walks are clean here and in CI.

## Verdict: PASS
