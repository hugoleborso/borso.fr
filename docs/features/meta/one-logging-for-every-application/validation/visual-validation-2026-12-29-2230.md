# Visual validation — One logging for every application

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel at `http://localhost:5181/`, last-loop-lepin at `http://localhost:5176/`. Last Loop of `main` (`58dec01fc`) was served at `http://localhost:5175/` for comparison
- Run at: 2026-12-29T22:30:34+00:00
- Tooling: agent-browser 0.45.1

Each site was built with `VITE_STAGE=preview` and a Sentry address pointing at a small local server that writes down every body it receives. The rows on reporting read those bodies. No real Sentry project was reached, so these rows prove what leaves the browser, not what Sentry indexes.

Behaviours 1 to 7 and 10 are about the APIs, the logs, the commit and CI. A browser shows none of them, so they have no row here and belong to the technical validation.

## Test data

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Stage that reports | `const REPORTING_STAGES = ['preview', 'integ', 'prod'] as const;` at `packages/shared/observability/browser/error-reporting.core.ts:1` | `preview`, and `local`, which must send nothing |
| Sentry address | `if (!isConfiguredText(inputs.dsn) \|\| !isReportingStage(inputs.stage)) return undefined;` in the same file | an address, and an empty one |
| Reset token | `const tokenSchema = z.string().min(1);` in `apps/archipel/api/src/accounts/accounts.schema.ts` | `SECRET-ONE-TIME-TOKEN-42`, refused by both APIs, and a real one Archipel's API issued |
| New password | `export const MAXIMUM_PASSWORD_LENGTH = 128;` at `apps/archipel/domain/account.types.ts:3` and `apps/last-loop-lepin/domain/account-limits.core.ts:2` | `TYPED-PASSWORD-123`, searched for in what is sent. The longest value was not typed, because this change does not touch the field |
| Browser errors | none | an exception nobody catches, a rejected promise nobody handles, a library that throws while the page starts |
| Rows added | none | one Archipel account, `visual@check.test`, and its reset request, both created through the API. The real token was read with `psql` |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 8 | "A browser error [...] on Archipel's site reach[es] Sentry with the tag `app: archipel`, on a stage that has a Sentry address" | Open the home page, throw an uncaught error and an unhandled rejection | Both bodies were received with `"tags":{"app":"archipel"}` and `environment: preview`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/08-archipel-home.png` | PASS |
| 02 | Behaviour 8 | "a page load on Archipel's site reach[es] Sentry with the tag `app: archipel`" | Open `/` and `/account` | The spans with `sentry.op: pageload` carry the attribute `app: archipel`, and so do their request spans | PASS |
| 03 | Behaviour 8 | "on a stage that has a Sentry address", so nothing leaves elsewhere | Build again with an empty address, then with stage `local`, and repeat the errors and page loads | 0 bodies received in each case. The pages opened and the reset form answered as usual | PASS |
| 04 | Behaviour 9 | "The one-time token of a password reset link never leaves with them", Archipel, refused link | Open `/account?reset=<token>`, submit, throw two errors, leave with the back arrow, throw again | Neither the token nor the typed password is in any body. The address sent is `/account`, and the navigation trace reads `from: /account, to: /settings`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/08-archipel-reset-refused.png` | PASS |
| 05 | Behaviour 9 | The same, Archipel, a real link that changes the password | Create an account, ask for a reset, open the link with its real token, submit, leave, throw | API answered 200, the real token is in 0 of 6 bodies. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/09-archipel-reset-done.png` | PASS |
| 06 | Behaviour 9 | The same, Last Loop | Open `/compte?reset=<token>`, submit, throw, press *Back to sign-in*, throw again, then break the page while it starts on that link | Neither the token nor the typed password is in any body. The address sent is `/compte`. A successful reset was tried on Archipel only. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/11-branch-last-loop-reset-refused.png` | PASS |
| 07 | Behaviour 11 | "Last Loop's site starts the same reporting as Archipel's, before anything else on the page" | Make a library of the page throw while it starts, on `main` and on the branch | `visual-check broken at start` was received once from the branch, tagged `app: last-loop-lepin`, and 0 times from `main`, which started its reporting later | PASS |
| 08 | Behaviour 11 | "What it reports and what it hides do not change" | Same steps on `main` and on the branch, then `diff` of the errors, spans, field names and breadcrumbs received | The only difference is the added `app` attribute on spans. 11 bodies on the branch. Read in the code, not run: with no stage set, `main` reported as `unknown` and the branch reports nothing. Both deploy workflows set the stage | PASS |
| 09 | Behaviour 11 | "Its page loads now carry the application's name too" | Open `/` and `/compte` on both | `pageload` spans carry `app: last-loop-lepin` on the branch, and no `app` on `main` | PASS |
| 10 | Goal | "No screen changes", Last Loop | Compare the screenshots of the home page, the reset page and the refused reset between `main` and the branch | `cmp` finds the three pairs identical, byte for byte, at 1280 × 720. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/11-main-last-loop-home.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/11-branch-last-loop-home.png` | PASS |
| 11 | Goal | "No screen changes", Archipel | `git diff origin/main...HEAD` on `apps/archipel/site`, then open the home and account pages | The site's diff is one import in `main.tsx` and the new setup file, which draws nothing. `main` was not served, because the moving sea makes two captures differ. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/I1-archipel-home-phone.png` | PASS |
| 12 | Invariant | No scroll except one list, every Archipel screen | `pnpm screens archipel` | `[screens] archipel: no defect on 132 screens and sheets, 3168 measures, 365 s` | PASS |
| 13 | Invariant | No scroll except one list, every Last Loop screen | `pnpm screens last-loop-lepin` | `[screens] last-loop-lepin: no defect on 151 screens and sheets, 3888 measures, 160 s` | PASS |
| 14 | Invariant | No unnecessary or long text, Archipel home | Read the page at 375 × 812 | No sentence, only the name and labels. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/I1-archipel-home-phone.png` | PASS |
| 15 | Invariant | No unnecessary or long text, Archipel reset page | Read the page and its two answers | "At least 10 characters.", "This link has expired. Ask for a new one.", "Password changed. Sign in with the new one." Each is needed. The hint takes one line at 375 px, the two answers one line at 1280 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/I2-archipel-reset-phone.png` | PASS |
| 16 | Invariant | No unnecessary or long text, Last Loop home | Read the page at 375 × 812 | "No edition announced", the only sentence, on one line. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/I3-last-loop-home-phone.png` | PASS |
| 17 | Invariant | No unnecessary or long text, Last Loop reset page | Read the page and its refusal | "This link no longer works. Ask for a new one.", needed, one line at 1280 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/I4-last-loop-reset-phone.png` | PASS |

No row asks how a record is created, because the change adds no screen that lists records.

## Notes

- No FAIL and no UNVERIFIABLE row.

## Verdict: PASS
