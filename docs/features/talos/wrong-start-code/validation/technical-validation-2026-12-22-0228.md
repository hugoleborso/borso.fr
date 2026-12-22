# Technical validation — A wrong start code says « Code incorrect »

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, none by design)
- Branch: claude/wizardly-greider-7c1743
- Base: 64bbe486a6b7bf149498c89b8b980c93345535e3
- Run at: 2026-12-22T02:30:14Z
- Round: 1
- Reviewed: 0dfd824bff86740de2b4d379230c27867a47b80b
- Touched workspaces: `@borso-app/talos` (site only)

0 use cases routed to /visual-validation; every behaviour is text chosen by deterministic code. Rows are built from the spec's *Behaviours* and *Data shape*, files from the diff.

Paths below are relative to `apps/talos/site/src/` unless they start with `apps/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape | `AuthFailure` is `{ request, status }`, or `null` when no API answered with a failure | components/organisms/auth-panel.core.ts:10, components/organisms/AuthPanel.tsx:27 | `readonly request: 'registration-options' \| 'passkey'; readonly status: number;` and `if (!(error instanceof ApiError)) return null;` | PASS |
| A02 | Data shape | The API and its answers do not change | diff name list | No file under `apps/talos/api/` is in the diff | PASS |
| A03 | Behaviour 1 | 401 on the registration options shows « Code incorrect » | lib/queries/passkey.queries.ts:37, components/organisms/auth-panel.core.ts:20 | `throw new RegistrationOptionsError(` then `'registration-options': 'auth.error.code'`; `fr.json:27` is `"auth.error.code": "Code incorrect"`. The API answers `'invalid-bootstrap-code': { status: 401 }` | PASS |
| A04 | Behaviour 2 | A code over 200 characters (400) shows « Code incorrect » | components/organisms/auth-panel.core.ts:18 | `REFUSED_STATUSES … new Set([BAD_REQUEST_STATUS, UNAUTHORISED_STATUS])`. `apps/talos/api/src/auth/auth.schema.ts:101` is `z.string().max(MAXIMUM_BOOTSTRAP_CODE_LENGTH)` with the constant at 200, refused as `'invalid-input': { status: 400 }` | PASS |
| A05 | Behaviour 3 | 400 or 401 on a verification shows « Passkey refusée », on registration and on sign-in | lib/queries/passkey.queries.ts:48 and :64, components/organisms/auth-panel.core.ts:22 | Both verifications throw a plain `ApiError`, read as `'passkey'`, then `passkey: 'auth.error.refused'` | PASS |
| A06 | Behaviour 4 | 403 shows « Connexion impossible » | components/organisms/auth-panel.core.ts:27 | `if (!REFUSED_STATUSES.has(failure.status)) return 'auth.error.generic';`; the former `[FORBIDDEN_STATUS]: 'auth.error.code'` entry is removed. Holds for both requests, so also when the options request is the one refused | PASS |
| A07 | Behaviour 5 | A cancelled prompt shows « Passkey annulée » | components/organisms/AuthPanel.tsx:28, components/organisms/auth-panel.core.ts:26 | `if (failure === null) return 'auth.error.cancelled';`. A temporary probe that made the passkey prompt reject rendered « Passkey annulée » | PASS |
| A08 | Behaviour 5 | Another API failure, such as 429, shows « Connexion impossible » | components/organisms/auth-panel.core.ts:27 | Same line as A06. A temporary probe answering 429 on the options rendered « Connexion impossible » | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <5 changed files>` | exit 0, no output | PASS |
| B02 | Names carry intent, no abbreviations | Read in full | `readAuthFailure`, `REFUSED_KEY_BY_REQUEST`, `RegistrationOptionsError`; none abbreviated | PASS |
| B03 | Magic numbers and strings are named | Read in full | `BAD_REQUEST_STATUS`, `UNAUTHORISED_STATUS`; the request literals are a typed union | PASS |
| B04 | Type assertions limited, no `any` | grep `\bany\b` and `\bas\b` on changed files | Only `as const` and `as const satisfies` | PASS |
| B05 | `noUncheckedIndexedAccess` | Read in full; `pnpm --filter @borso-app/talos run typecheck` | `REFUSED_KEY_BY_REQUEST[failure.request]` is keyed by the full union, no array access; typecheck exit 0 | PASS |
| B06 | `useEffect` is a smell | grep `\buseEffect\(` on changed files | none found | PASS |
| B07 | Standards checklist, every `reviewer` bullet | `AuthPanel.tsx`, `auth-panel.core.ts` and `passkey.queries.ts` read in full | No finding. The form uses `useForm`, the core file holds the decision, the test copies `test-component-render` with the shipped catalogue | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 64bbe486a6b7bf149498c89b8b980c93345535e3 --coverage --reporter=verbose` | 0; 8 files, 85 tests, including `AuthPanel.test.tsx` (4) and `auth-panel.core.test.ts` (11); coverage 100% | PASS |
| C02 | @borso-app/talos | back-e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 64bbe486a6b7bf149498c89b8b980c93345535e3 apps/talos` | 0; `auth-panel.core.ts` 18 killed, 0 survived | PASS |
| C04 | @borso-app/talos | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. Wrong code (401) shows « Code incorrect » | `says the code is wrong when the start code is refused`, components/organisms/AuthPanel.test.tsx:65; `expect(await screen.findByText('Code incorrect')).toBeTruthy()` (:73) | PASS |
| D02 | 2. Too long a code (400) shows « Code incorrect » | `reads a %i on the registration options as a wrong start code`, components/organisms/auth-panel.core.test.ts:19; `expect(selectAuthErrorKey({ request: 'registration-options', status })).toBe('auth.error.code')`. The request wiring is held by D01 | PASS |
| D03 | 3. Refused passkey when creating the first one | `says the passkey is refused when the new passkey is`, components/organisms/AuthPanel.test.tsx:77; `expect(await screen.findByText('Passkey refusée')).toBeTruthy()` (:81). 400 is held by auth-panel.core.test.ts:23 | PASS |
| D04 | 3. Refused passkey when signing in | `says the passkey is refused when signing in with it is`, components/organisms/AuthPanel.test.tsx:92; `expect(await screen.findByText('Passkey refusée')).toBeTruthy()` (:96) | PASS |
| D05 | 4. Passkey created meanwhile (403) shows « Connexion impossible » | `does not blame the code when a passkey was created meanwhile`, components/organisms/AuthPanel.test.tsx:85; `expect(await screen.findByText('Connexion impossible')).toBeTruthy()` (:89). 403 on the options is held by auth-panel.core.test.ts:27 | PASS |
| D06 | 5. A cancelled prompt shows « Passkey annulée » | Half covered. `reads no API failure as a cancelled ceremony` (auth-panel.core.test.ts:15) asserts `null` gives the key, but no test makes the prompt reject. Failing case: with AuthPanel.tsx:28 changed to `return { request: 'passkey', status: 500 }`, a cancelled prompt shows « Connexion impossible » and all 350 core tests under `components/organisms` still pass (measured). The shipped code is right (A07), so nothing breaks today. Fix size: one test, with `startPasskeyRegistration` rejecting | FAIL (non-blocking) |
| D07 | 5. Any other API failure (429) shows « Connexion impossible » | `falls back for a %i on either request`, components/organisms/auth-panel.core.test.ts:27; `expect(selectAuthErrorKey({ request: 'passkey', status })).toBe('auth.error.generic')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep shared state? | No `*.service.ts`, `*.repository.ts` or `*.controller.ts` in the diff. Grep for `insert(`, `update(`, `delete(`, `transaction(`, `onConflict` in the changed site files finds nothing. The one new module-level collection, `REFUSED_STATUSES`, is a read-only constant in the browser | PASS |

## Blocking findings

None.

## Non-blocking findings

- D06 — No test makes the passkey prompt reject, so breaking the « Passkey annulée » wiring in `AuthPanel.tsx:28` leaves the suite green.

## Notes

- Which text should an unreachable API show? A temporary probe that made `fetch` reject on the registration options rendered « Passkey annulée ». *Data shape* asks for that (`null` when no API answered with a failure), while behaviour 5 says any other failure shows « Connexion impossible ». The base did the same, so this branch does not change it. The spec contradicts itself here, so no row fails.

## Verdict: PASS
