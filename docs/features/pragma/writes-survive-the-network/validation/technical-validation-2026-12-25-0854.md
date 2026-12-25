# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: 7d018fbe96e86dc96d226eb784d43fe292206295
- Run at: 2026-12-25T09:20:00Z
- Round: 1
- Reviewed: 59951202c1c337ef8291e9da648a5f6cbf135f0e
- Touched workspaces: `@borso-app/pragma`, its site only

Nothing blocks. The install offer no longer starts a scroll on the page of a song (33h), and the account page no longer scrolls offline at 1280 x 640 (B04 of the last report). One small finding remains, non-blocking and older than this revision.

This round reads one commit, `59951202c`, the revision made since the report of 2026-12-25 07:50, which passed. It changes one class list in each of two components, and no line of this spec. It amends behaviour 33 of `screens-fit`, so the claims come from that amendment and from the commit message. The files come from the diff. The other rows of the specs stand in the earlier reports.

2 claims routed to /visual-validation; out of scope for this report. They are layout claims: the height of the install offer, and the gaps of the account. A01 to A04 give browser measures for them all the same.

`S` is `apps/pragma/site/src`. The browser runs used the local app of this worktree, with its own database, the full test data of the visual reports, and headless Chromium. The offer was drawn with the user agent of an Android tablet. "Before" is the same page with the old spacing put back by a style rule, not a build of the old commit.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | 33 of `screens-fit` | spec amended after the plan; files taken from the diff | the 2 changed files under `S` | `git diff 7d018fbe9..HEAD`: `InstallBanner.tsx` and `AccountSettings.tsx`, one line each | PASS |
| A01 | 33 of `screens-fit`, 33h | "On a computer under 768 px high, one line at the top never starts a scroll on the page of a song", for the install offer | S/components/molecules/InstallBanner.tsx:20 | `pl-4 pr-1 py-1 sm:py-0`. At 640, 768, 900, 1024 and 1280 wide, 553 to 767 high, the offer never makes the page scroll more than without it. Names of 57 to 60 characters: Info, Notes and Accords at every pixel. Two songs with usual names: Info, Notes, Accords and Prises at every second pixel. With the old padding, Info started a scroll at 1280 x 581 (0 to 1 px) and lengthened it by up to 5 px at 640, 768 and 900 wide, as the visual report of 07:50 says | PASS |
| A02 | 33 of `screens-fit` | "nor on practice mode from 608 px high" | same | Practice mode with the offer scrolls 0 px at the same five widths, every second pixel from 553 to 767 | PASS |
| A03 | commit message | "on a wide screen the offer was 53 px high where a refusal is 45 ... The padding around its 44 px buttons goes there" | same | Measured 45 px now and 53 with the old padding, at the five widths. The phone keeps `py-1`. The focus ring stays whole, because S/styles/tokens.css:332 draws it inside the line: `[data-top-strip] :focus-visible { outline-offset: -3px; }`. Seen on "Me montrer" at 768 x 720 | PASS |
| A04 | 33 of `screens-fit`, B04 of the last report | "the gaps of the page of a song shrink too, and those of the account on any low screen" | S/components/organisms/AccountSettings.tsx:79 | `sm:px-9 sm:py-7 short-screen:gap-2 short-screen:py-2`. Computed at 1024 and 1280 x 600: 8 px of padding and 8 px of gap, so the low-screen class wins over `sm:py-7`. At 767 high they are 28 and 12. The profile tab at 1280 wide: offline at 640, 24 px before and 0 now; offline at 655, 9 and 0; at 600 without a line, 27 and 0. At 1024 and 1280 wide, no tab scrolls more than before at the 11 heights measured | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 2 changed files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the 2 changed files | `as const` only, S/components/organisms/AccountSettings.tsx:30 and 37 | PASS |
| B03 | Types | `pnpm run typecheck` in `apps/pragma` | exit 0 | PASS |
| B04 | Standards checklist, `docs/standards/05-frontend-architecture.md`: "checks both product invariants on every screen a change touches" | S/components/organisms/AccountSettings.tsx:79, read in full | `short-screen:gap-2 short-screen:py-2` starts under 608 px high, one step too low for the profile tab. **Failing case:** `/account` at 1280 x 608 without a line scrolls 19 px, and 0 at 607. Offline it scrolls 4 px at 608, 5 at 607 and 12 at 600. Non-blocking, because `screens-fit` promises 1280 x 720, where it scrolls 0 px without a line, offline and with the offer, and nothing is out of reach. Introduced: pre-existing, the class is the one of `06d198224`. Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 7d018fbe96e86dc96d226eb784d43fe292206295 --coverage --reporter=verbose` | 0, 7 files, 163 tests, among them `InstallOffer.test.tsx`, `AccountPage.test.tsx`, `AppShell.test.tsx` and `design-tokens.utils.test.ts`. Coverage measured no file, because the diff changes components only | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 33 of `screens-fit`: the install offer starts no scroll on the page of a song nor on practice mode | jsdom has no layout, and no unit test holds the height. A01 to A03 give the measures | routed to /visual-validation |
| D02 | 33 of `screens-fit`: the gaps of the account shrink on any low screen | jsdom has no layout. A04 gives the measures | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git diff --stat 7d018fbe9..HEAD` lists two components of `apps/pragma/site/src`, documents and logs. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file, and no module-level state added | PASS |

## Blocking findings

None.

## Non-blocking findings

- B04 — the profile tab of the account still scrolls on a computer at 608 px high, and by a few pixels offline just under it. It did before this revision.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The last report said the five tabs of the account scroll alike. That does not hold: only the profile does at 600, 607 and 608 high. Sign-in and language never scroll at 1024 and 1280 wide. Calendar and notifications scrolled only with the old gaps, or at 553 high.
- The page of a song was not measured with the offer on Liens, which draws no offer. The offline line and a refusal were not swept again on that page, because their code did not change.
- At 640 wide the profile tab scrolls 4 px offline and 12 px with the offer at 720 high, with the old gaps as with the new ones. Is a window that narrow and that low one the spec means to fit?

## Verdict: PASS
