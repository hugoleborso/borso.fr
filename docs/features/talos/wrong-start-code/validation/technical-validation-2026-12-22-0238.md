# Technical validation — A wrong start code says « Code incorrect »

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, none by design)
- Branch: claude/wizardly-greider-7c1743
- Base: 0dfd824bff86740de2b4d379230c27867a47b80b
- Run at: 2026-12-22T02:39:55Z
- Round: 1
- Reviewed: ef7b0ac02b8d32e5957b530834a4d9c523131bc5
- Touched workspaces: `@borso-app/talos` (site only)

0 use cases routed to /visual-validation; every behaviour is text chosen by deterministic code. The base is the branch's previous commit, so the diff is the single commit `ef7b0ac02`. Behaviours 1 to 4 were implemented before that base, and are re-checked here because the commit rewrites the function that decides them. Rows come from *Behaviours* and *Data shape*, files from the diff.

`organisms/` below stands for `apps/talos/site/src/components/organisms/`, and `passkey.queries.ts` is in `apps/talos/site/src/lib/queries/`.

"Probe" means a temporary test, deleted after the run, that rendered `AuthPanel` with the real `passkey.adapter` and `@simplewebauthn/browser`, and stubbed only `fetch` and `navigator.credentials`. Its 8 cases passed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape | `{ request, status }` when the API answered with a failure | organisms/auth-panel.core.ts:10, organisms/AuthPanel.tsx:32 | `readonly request: 'registration-options' \| 'passkey'; readonly status: number;` and `return { request, status: error.status };` | PASS |
| A02 | Data shape | `'prompt-cancelled'` on `NotAllowedError` or `AbortError` | organisms/auth-panel.core.ts:34-41, organisms/AuthPanel.tsx:30 | `error instanceof Error && CANCELLED_PROMPT_ERROR_NAMES.has(error.name)`. The library wraps the browser error and keeps its name (`this.name = name ?? cause.name` in `webAuthnError.js`), so the check holds on real errors | PASS |
| A03 | Data shape | `'unanswered'` for anything else | organisms/AuthPanel.tsx:30 | `return isCancelledPrompt(error) ? 'prompt-cancelled' : 'unanswered';` | PASS |
| A04 | Data shape | The API and its answers do not change | diff name list | No file under `apps/talos/api/` is in the diff | PASS |
| A05 | Behaviours 1 and 2 | 401 or 400 on the registration options shows « Code incorrect » | organisms/auth-panel.core.ts:22-26, :45-46, passkey.queries.ts:37 | `'registration-options': 'auth.error.code'`, reached through `throw new RegistrationOptionsError(`; `fr.json:27` is `"auth.error.code": "Code incorrect"` | PASS |
| A06 | Behaviour 3 | 400 or 401 on a verification shows « Passkey refusée », creating and signing in | organisms/auth-panel.core.ts:26, passkey.queries.ts:48 and :64 | `passkey: 'auth.error.refused'`; both verifications throw a plain `ApiError` | PASS |
| A07 | Behaviour 4 | 403 shows « Connexion impossible » | organisms/auth-panel.core.ts:45 | `if (!REFUSED_STATUSES.has(failure.status)) return 'auth.error.generic';` | PASS |
| A08 | Behaviour 5 | A cancelled prompt shows « Passkey annulée » | organisms/auth-panel.core.ts:30, :44 | `'prompt-cancelled': 'auth.error.cancelled'`. The probe rejected the ceremony with a `DOMException` of each name, creating and signing in, and read « Passkey annulée » four times | PASS |
| A09 | Behaviour 5 | Any other failure the API answers, such as 429, shows « Connexion impossible » | organisms/auth-panel.core.ts:45 | Same line as A07 | PASS |
| A10 | Behaviour 6 | A connection that drops before the API answers shows « Connexion impossible » | organisms/auth-panel.core.ts:31, organisms/AuthPanel.tsx:30 | `unanswered: 'auth.error.generic'`. The probe dropped the options, then the verification, creating and signing in, and read « Connexion impossible » four times | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <4 changed files>` | exit 0, no output | PASS |
| B02 | Type assertions limited, no `any` | `grep -nP '\bany\b\|\bas\b'` on the 4 changed files | Only `as const` and `as const satisfies`; `pnpm --filter @borso-app/talos run typecheck` exits 0 | PASS |
| B03 | Standards checklist: "a submit button disabled until the form is complete has a line beside it saying what is missing, as `FormGapsNote` does" (06) | `AuthPanel.tsx` read in full | `disabled={isSubmitting \|\| !canSubmitBootstrapCode(code)}` at organisms/AuthPanel.tsx:97, with no line beside it. Case: open the form with an empty code, and the button is grey with nothing saying the code is missing. Introduced: pre-existing; Fix size: one file, plus a text in `fr.json` | FAIL (non-blocking) |
| B04 | Standards checklist, every other `reviewer` bullet | `AuthPanel.tsx` and `auth-panel.core.ts` read in full, against blueprints `organism-form` and `core-view-intent` | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 0dfd824bff86740de2b4d379230c27867a47b80b --coverage --reporter=verbose` | 0; 8 files, 91 tests, including `AuthPanel.test.tsx` (6) and `auth-panel.core.test.ts` (15); coverage 100% | PASS |
| C02 | @borso-app/talos | back-e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 0dfd824bff86740de2b4d379230c27867a47b80b apps/talos` | 0; `auth-panel.core.ts` 22 killed, 0 survived | PASS |
| C04 | @borso-app/talos | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. Wrong code (401) shows « Code incorrect » | `says the code is wrong when the start code is refused`, organisms/AuthPanel.test.tsx:67; `expect(await screen.findByText('Code incorrect')).toBeTruthy()` (:75) | PASS |
| D02 | 2. Too long a code (400) shows « Code incorrect » | `reads a %i on the registration options as a wrong start code`, organisms/auth-panel.core.test.ts:39; `expect(selectAuthErrorKey({ request: 'registration-options', status })).toBe('auth.error.code')` (:40). D01 holds the request wiring | PASS |
| D03 | 3. Refused passkey when creating the first one | `says the passkey is refused when the new passkey is`, organisms/AuthPanel.test.tsx:79; `expect(await screen.findByText('Passkey refusée')).toBeTruthy()` (:83). 400 is held by organisms/auth-panel.core.test.ts:44 | PASS |
| D04 | 3. Refused passkey when signing in | `says the passkey is refused when signing in with it is`, organisms/AuthPanel.test.tsx:114; `expect(await screen.findByText('Passkey refusée')).toBeTruthy()` (:118) | PASS |
| D05 | 4. Passkey created meanwhile (403) shows « Connexion impossible » | `does not blame the code when a passkey was created meanwhile`, organisms/AuthPanel.test.tsx:87; `expect(await screen.findByText('Connexion impossible')).toBeTruthy()` (:91) | PASS |
| D06 | 5. A cancelled prompt shows « Passkey annulée » | `says the passkey is cancelled when the owner dismisses its prompt`, organisms/AuthPanel.test.tsx:94; `expect(await screen.findByText('Passkey annulée')).toBeTruthy()` (:101). It fails when AuthPanel.tsx:30 always returns `'unanswered'` (measured). `AbortError` is held by organisms/auth-panel.core.test.ts:21 | PASS |
| D07 | 5. Any other API failure (429) shows « Connexion impossible » | `falls back for a %i on either request`, organisms/auth-panel.core.test.ts:47; `expect(selectAuthErrorKey({ request: 'passkey', status })).toBe('auth.error.generic')` (:51) | PASS |
| D08 | 6. A dropped connection shows « Connexion impossible » | `does not call a dropped connection a cancelled passkey`, organisms/AuthPanel.test.tsx:104; `expect(await screen.findByText('Connexion impossible')).toBeTruthy()` (:111). It fails when AuthPanel.tsx:30 always returns `'prompt-cancelled'` (measured). The committed test drops the registration options only; the other three requests go through the same `readAuthFailure`, and the probe covered them | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep shared state? | No `*.service.ts`, `*.repository.ts` or `*.controller.ts` in the diff. The one new module-level collection, `CANCELLED_PROMPT_ERROR_NAMES` (organisms/auth-panel.core.ts:34), is a `ReadonlySet` constant in the browser | PASS |

## Blocking findings

None.

## Non-blocking findings

- B03 — The start-code button is disabled on an empty code with no line saying what is missing. Pre-existing.

## Notes

- The earlier report's non-blocking D06 (no test made the prompt reject) and its open question about an unreachable API are both settled by this commit, in D06 and D08 above.
- WebAuthn also raises `NotAllowedError` when the prompt times out (known from its specification, not probed here), and the visual report saw it when Chromium refused the ceremony itself. Both show « Passkey annulée ». The spec's *Data shape* chooses that name, so no row fails.

## Verdict: PASS
