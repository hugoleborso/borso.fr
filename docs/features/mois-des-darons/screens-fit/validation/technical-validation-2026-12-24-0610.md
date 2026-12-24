# Technical validation — Every screen of Mois des darons fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/mois-des-darons-screens-fit
- Base: 637260f75a06defe97bb0da0508d4470c2a2a2b0
- Run at: 2026-12-24T06:32:00Z
- Round: 1
- Previous report: [`technical-validation-2026-12-24-0346.md`](technical-validation-2026-12-24-0346.md), round 2, PASS
- Reviewed: 0c99df6e6067481191174791f04bb77efb2ed069
- Touched workspaces: @borso-app/mois-des-darons (site only)

The brief named two branches to reset onto, `claude/screens-as-component-tests-179808611916425` and `claude/mois-des-darons-screens-fit`. This report reads the second. It holds the four earlier reports of this spec and changes this application alone. The first is a scrolling feature across several applications.

This revision is one commit, `4fd4a4ddc`, which adds Behaviour 14. The merge `0c99df6e6` sits above it, so the files come from the first-parent log. Behaviours 1 to 13 stand in the earlier reports and have rows here only where this commit could break them. 5 use cases routed to `/visual-validation`; out of scope for this report.

Paths are relative to `apps/mois-des-darons/site/src/`. "Probe" is a Chromium run of this branch's site, API and seeded local database, with an iPhone user agent, touch and reduced motion. It ran at 375x540 and 375x667, with and without the install invitation. Titles, pseudos and totals were changed in the answers, and failures came from cut requests.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 14 | Every screen and sheet fits at 375x540, and nothing scrolls but the lists | styles/tokens.css:119-120 | `--window-shortage: clamp(0rem, 41.6875rem - var(--window-height), 7.9375rem);`. Probe: no page overflow on sign-up and sign-in (two errors, offline), the goal refused offline, `Jours`, `Course`, `Moi` with both failures, the declaration with a photo offline, the points won, the authorisation (asked, offline, expired) and `Assistant`. No sheet overflows: vote with the limit and the vote both failed, refusal, photo, goal, proposal, member, password. Titles were 80 characters of words and 80 `W`. What scrolls is a list, or the typed text inside the `Détail` field | PASS |
| A02 | 14 | Every button stays reachable at 44 px | components/atoms/Button.tsx:12, components/molecules/LongText.tsx:47 | `min-h-[calc(3.75rem-var(--window-shortage)*0.1)]`. Probe: no button, choice or field under 44 px in any state above. The `Tout lire` area covers 4 px of `Redéclarer` and leaves 44 | PASS |
| A03 | 14 | No text goes under 11 px | components/atoms/Starburst.tsx:10, 15 | `text-[max(1.2em,0.6875rem)]`. Probe: no visible text under 11 px in any state above | PASS |
| A04 | 14 | Nothing visible at 375x667 disappears | components/organisms/GoalStarburst.tsx:54, components/atoms/Starburst.tsx:14 | `{goalPoints ?? <Icon name="add" className="size-11" strokeWidth={3} />}` in a badge now sized `size-(--burst-size)`. **Failing case:** sign in as `Pantoufle`, who has no goal, on an iPhone at 375x540 with the install invitation showing, and open `Classement` in January. The badge shrinks to 58 px and its `+` stays at 44, so the word `objectif` is pushed over the top edge. The label spans 12.5 to 31.6 px and the badge starts at 14.9. The word is butter on a butter page, so its ends vanish and it cannot be read. At 375x667 it is whole inside the badge. Measured the same on `Classement` and `Jours` in January, and on the countdown in December, where the label starts at 143.5 and the badge at 145.8. Without the invitation it stays inside | FAIL (blocking) |
| A05 | 14 | Decoration gives way first, then spacing, then titles | components/organisms/OwnPoster.tsx:40, components/molecules/Sheet.tsx:16 | `[--portrait-size:max(5.5rem,9rem-var(--window-shortage)*0.5)]` against `--long-title-size: calc(1.25rem - var(--window-shortage) * 0.03)`. At the full shortage the portrait loses 56 px and a long title 4 | PASS |
| A06 | 14 | Behaviours 1 to 13 stay true at their own sizes | styles/tokens.css:119-120, 155-156 | Both shortages are `0rem` from 1024 px wide, and compute to 0 at 667 px. Probe at 375x667: every state of A01 fits there too, with and without the invitation | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <38 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` over the same files | One match, the words `at most, as %s` in a test title | PASS |
| B03 | Standards checklist, every `reviewer` bullet | Changed source files read against the list | No finding. The page sizes are built on `svh`, and `dvh` stays in the sheets. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |
| B04 | Types | `pnpm --filter @borso-app/mois-des-darons run typecheck` | exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 637260f75a06defe97bb0da0508d4470c2a2a2b0 --coverage --reporter=verbose` | 0. 22 files, 120 tests. `poster-name.core.ts` covered at 100 % | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm exec vitest run --project core` on `small-window.test.tsx`, `styles/screen-room.test.ts`, `screens-fit.test.tsx`, `components` and `routes` | 0. 50 files, 315 tests. Run with the change of D09 or D16 in place, which none of them notices | PASS |
| C03 | @borso-app/mois-des-darons | e2e | not run: the feature changed no api/ or domain/ file | PASS |
| C04 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh 637260f75a06defe97bb0da0508d4470c2a2a2b0 apps/mois-des-darons/site/src/components/atoms/poster-name.core.ts` | 0. Score 100, 13 killed, 0 survived | PASS |
| C05 | @borso-app/mois-des-darons | Every `*.utils.ts` has its `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

"Red" means the test failed when the named rule was broken in the source, which was then restored.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 14. Sign-up with two field errors has the room it needs | `holds a sign-up with two field errors`, small-window.test.tsx:74; `expect(height).toBeLessThanOrEqual(SAFARI.height)` at :87. Red with `--window-shortage: 0rem` | PASS |
| D02 | 14. The goal refused offline has the room it needs | `holds a goal refused offline`, small-window.test.tsx:90; same assertion at :108. Red with `--window-shortage: 0rem` | PASS |
| D03 | 14. The declaration with a photo, a failure and the invitation | `holds a declaration with a photo and a failure over the install invitation`, small-window.test.tsx:111; `expect(content).toBeLessThanOrEqual(room)` at :149. Red with `--shell-shortage: 0rem` | PASS |
| D04 | 14. The refusal of a success with its two messages | `holds the refusal of a success with a photo, its two messages shown`, small-window.test.tsx:152; assertion at :188. Red with `--window-shortage: 0rem` | PASS |
| D05 | 14. `Moi` over the invitation | `holds the whole of Moi over the install invitation, a name of two lines included`, small-window.test.tsx:191; assertion at :224. Red with `--shell-shortage: 0rem` | PASS |
| D06 | 14. `Jours`, with and without the invitation | `holds the days on a phone of $height pixels` and `holds the days and the install invitation on an iPhone of $height pixels`, styles/screen-room.test.ts:61 and :68; assertions at :64 and :73. Both red with `--shell-shortage: 0rem` | PASS |
| D07 | 14. Every other screen and sheet fits | routed to /visual-validation. Measured in A01 | routed to /visual-validation |
| D08 | 14. The bar, the days and the limit choices stay at 44 px | `keeps the bar and the days tappable in Safari under the install invitation`, styles/screen-room.test.ts:77, assertions at :79-80, and `keeps every shrunk button at 44 pixels and every shrunk label at 11`, small-window.test.tsx:227, assertion at :256. The second is red when the choices shrink twice as fast | PASS |
| D09 | 14. The large button stays at 44 px | None. **Failing case:** with `*0.2` for `*0.1` in components/atoms/Button.tsx:12, `Rejoindre le défi`, `Valider` and `C'est fait` are 34.6 px high at 540, and all 315 tests pass. The test at small-window.test.tsx:227 says `every shrunk button` and measures the limit choice alone. Not blocking, because the button is 47.3 px today | FAIL (non-blocking) |
| D10 | 14. The labels of the badges stay at 11 px | Same test, `toBeGreaterThanOrEqual(SMALLEST_TEXT)` at small-window.test.tsx:247, :250 and :253. Red with `0.5625rem` | PASS |
| D11 | 14. Every button is reachable on the screen, not covered | routed to /visual-validation. Measured in A02 | routed to /visual-validation |
| D12 | 14. Nothing visible at 375x667 disappears | routed to /visual-validation. A04 is the case that fails | routed to /visual-validation |
| D13 | 14. Decoration, then spacing, then titles | routed to /visual-validation. Rates read in A05 | routed to /visual-validation |
| D14 | 14. Behaviours 1 to 13 lose nothing at their own sizes | `takes nothing from the screens at $width by $height pixels`, styles/screen-room.test.ts:83; `toBe(0)` at :86 and :87 | PASS |
| D15 | 14. The authorisation, the points won and the sheets of a task look right at 540 | routed to /visual-validation. Measured in A01 | routed to /visual-validation |
| D16 | Commit `4fd4a4ddc`: a two-word name keeps its words whole beside a score of five digits | `gives a name less room beside a wide score`, components/atoms/poster-name.core.test.ts:17, holds the size rule. No test holds its use. **Failing case:** with `lettersBeside` always 0 at components/organisms/OwnPoster.tsx:37, `MAMMOUTH MOQUEUR` with 12345 points takes the `short` size again, and all 315 tests pass. The spec does not name this rule | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep server state? | `git log --first-parent --no-merges --name-only --format= 637260f75..HEAD` lists files under `site/` and `docs/` only, and the diff adds no module-level `Map`, `Set` or `let` | PASS |

## Blocking findings

- A04 — For a member with no goal, on a small iPhone in Safari with the install invitation showing, the word `objectif` spills out of its badge and cannot be read. The `+` keeps its size while the badge shrinks. Introduced by `4fd4a4ddc`.

## Non-blocking findings

- D09 — No test holds the large button at 44 px, although a test title says every shrunk button is held.
- D16 — No test holds the smaller name beside a score of five digits on `Moi`.

## Notes

- On `Jours` at 375x540 with the invitation, the list of the shown day has room for one success of three, against three of three at 667. The others are one swipe away in the marked list, so this breaks no line of the spec. Is one line enough for *"the successes of the chosen day stay readable"*?
- `Tout lire` now covers the top 4 px of `Redéclarer` in `Fil`, measured at 540 and 667. A tap there opens the reason instead.
- Heights between 540 and 667 were not swept, and 1280x720 was not measured again. For the computer, A06 rests on the two shortages being 0.
- The feed without a success, the list of assistants and the disconnect sheet were not measured here.

## Verdict: FAIL
