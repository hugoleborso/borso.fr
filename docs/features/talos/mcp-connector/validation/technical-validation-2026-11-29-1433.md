# Technical validation — Talos memory as a remote MCP connector

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: feat/talos-mcp-connector
- Base: 90f27b0027011fee805105a7be15f85843cc85ff
- Run at: 2026-11-29T14:36:46Z
- Round: 1
- Reviewed: 551161c6d34fb04f25df399d085ddf9cbc13310e
- Touched workspaces: @borso-app/talos

The previous report (technical-validation-2026-11-29-1409.md) passed 90f27b0. This round reviews only `90f27b0...551161c6`, the fix for visual-validation-2026-11-29-1416.md rows 03, 16 and 28. The only code commit is `551161c6`. The rest of the spec was graded in the previous report and is not re-graded here. HEAD moved to `cbf635a2` during the review. `git diff --name-only 551161c6 HEAD -- . ':!docs/features' ':!docs/kaizen'` prints nothing, so lint, tests and mutation ran in the working tree. No merge commit sits above the base.

1 use case routed to /visual-validation (R2.7, layout at 375 px); out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | R2.1 | "A bad client or redirect address answers an error page" | apps/talos/api/src/oauth/oauth.service.ts:105, apps/talos/site/src/components/organisms/consent-panel.core.ts:44-47, ConsentPanel.tsx:124-136 | `if (verdict.kind === 'refused') return buildAuthorizationErrorLocation(issuer, verdict.error);` then on the site `const refusalKey = selectRefusalKey(search);` and `refused: <Refused messageKey={refusalKey ?? 'consent.invalid'} />` | PASS |
| A02 | R2.1 | "... and never redirects" | apps/talos/api/src/oauth/oauth.controller.ts:67-72 | `return context.redirect(locateMalformedAuthorization(), 302);` and `context.redirect(await beginAuthorization(context.req.valid('query')), 302)`. `GET /oauth/authorize?client_id=no-such-client&...` now answers 302 to `https://talos.borso.fr/oauth/consent?error=invalid_client` (asserted at oauth.controller.test.ts:252-255), where the spec sentence reads "never redirects". The target is Talos's own fixed origin built from the issuer and a code, never the client's address (oauth.core.ts:168-169), so the RFC 6749 §4.1.2.1 property the sentence protects holds. INVARIANTS.md:18 was reworded to "never to the client's address"; spec R2.1 was not. | FAIL (non-blocking) |
| A03 | R2.1 | "A valid request redirects to the site's `/oauth/consent` with the same parameters" | apps/talos/api/src/oauth/oauth.service.ts:112 | `return buildConsentLocation(issuer, query);` | PASS |
| A04 | R2.1 | A fault after the client and address are known still redirects back to the client with `error` and `state` (unchanged behaviour, return type reshaped) | apps/talos/api/src/oauth/oauth.service.ts:106-110 | `return buildRedirectLocation(verdict.redirectUri, { error: verdict.error, state: verdict.state, });` | PASS |
| A05 | R2.1 | A malformed query (a field over its length) is not echoed to a client address | apps/talos/api/src/oauth/oauth.service.ts:98-100 | `return buildAuthorizationErrorLocation(readOAuthIssuer(), 'invalid_request');` | PASS |
| A06 | R2.7 | "The page works at 375 px wide" with a 200-character client name | apps/talos/site/src/components/organisms/ConsentPanel.tsx:86 | `<p className="m-0 text-body text-ink break-words">{t('consent.question', { clientName })}</p>` | routed to /visual-validation |
| A07 | R2.2, R2.6 (visual row 28, an edge the spec does not name) | A failed options request shows a connection failure with a retry, a 4xx still shows the invalid request | apps/talos/site/src/components/organisms/consent-panel.core.ts:50-58 | `if (progress.failureStatus === undefined) return 'ready';` / `return isUnreachable(progress.failureStatus) ? 'unreachable' : 'invalid';` | PASS |
| A08 | R14.2 (INVARIANTS) | The reworded oauth invariant is still true and carries `Held by:` | apps/talos/api/src/oauth/INVARIANTS.md:18-19 | "...is sent to the site's own `/oauth/consent?error=<code>` page, never to the client's address." / `Held by: ... › never redirects an unknown client or an unregistered address, and redirects other faults back` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <10 changed .ts/.tsx files>` with output redirected | exit 0, no diagnostics (only the sandbox's Node engine warning) | PASS |
| B02 | No abbreviations / 1-letter locals | read in full | none found. New names: `refusalKey`, `failureStatus`, `isRetrying`, `OVERLONG_STATE_LENGTH`, `LONGEST_CLIENT_NAME` | PASS |
| B03 | Magic numbers and strings are named | read in full | `FIRST_SERVER_ERROR_STATUS = 500` (consent-panel.core.ts:19), `AUTHORIZATION_ERROR_PARAMETER = 'error'` (:18), `OVERLONG_STATE_LENGTH = 1_001` (oauth.controller.test.ts:30). `'invalid_request'` at oauth.service.ts:99 is an `OAuthErrorCode` literal, typed | PASS |
| B04 | Type assertions limited, no `any` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\|unknown)'` on changed files | none found; `as const` only in tests | PASS |
| B05 | `noUncheckedIndexedAccess` | read in full | no new index access; `REFUSAL_KEY_BY_ERROR.get(error) ?? 'consent.invalid'` (consent-panel.core.ts:47) guards the lookup | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B07 | Standards checklist: "a test name states the behaviour and the condition" (10-testing) | read in full | `it('never redirects an unknown client or an unregistered address, and redirects other faults back'` at apps/talos/api/src/oauth/oauth.controller.test.ts:245 now asserts `expect(unknownClient.status).toBe(302);` (:252). The name says the opposite of what it asserts; INVARIANTS.md:19 cites the same name. Introduced: this branch; Fix size: one file plus the `Held by:` line | FAIL (non-blocking) |
| B08 | Standards checklist: "a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" (01-naming) | read INVARIANTS.md in full against oauth.service.ts | rule at INVARIANTS.md:18 matches oauth.service.ts:98-105 | PASS |
| B09 | Standards checklist: verb table, "a `build…`, `project…` or `select…` returns what its verb says" (01-naming) | read in full | `buildAuthorizationErrorLocation` builds a string (oauth.core.ts:168); `selectRefusalKey` chooses one key or `null` (consent-panel.core.ts:44); `locateMalformedAuthorization` is outside the table and returns the location it names | PASS |
| B10 | Standards checklist: "a boolean name is not negated" (01-naming) | read in full | `isRefused`, `isEnabled`, `isRetrying`, `isUnreachable`; none read as a double negative inside a `!` | PASS |
| B11 | Standards checklist: "a comment documents something the code cannot say" (01-naming) | read in full | no comment added | PASS |
| B12 | Standards checklist: "a key's dotted path names the screen and the element" (09-i18n) | read fr.json:35-37 | `consent.error.invalid-client`, `consent.error.invalid-redirect-uri`, `consent.unreachable`; kebab segments match `auth.sign-in` | PASS |
| B13 | Standards checklist: "no new page subtitle, field hint or button label explains the interface" (05-frontend) | read in full | `common.retry` "Réessayer" is a short label; the two refusal sentences say what the screen cannot show (which side to restart) | PASS |
| B14 | Standards checklist: "a prop set has not grown a family of booleans where one variant string belongs" (05-frontend) | read ConsentPanel.tsx in full | `ConsentProgress` (consent-panel.core.ts:25-30) is the input `selectConsentView` reduces to the one `ConsentView` string; component props gained `isRetrying` only | PASS |
| B15 | Standards checklist: "untrusted input is parsed with Zod rather than annotated into shape" (03-typing) | read in full | the `error` query parameter is read with `URLSearchParams.get` and looked up in a closed map, never cast (consent-panel.core.ts:45-47); a prototype key is tested (`'?error=constructor'`, consent-panel.core.test.ts:33) | PASS |
| B16 | Standards checklist: route composes organisms, every screen at 375 px, 06, 07, 08, 11, 12, 14 bullets | read in full | ConsentPage.tsx unchanged; no mutation, effect, disable comment, variant set, table write or hook added; 375 px routed to /visual-validation | PASS |
| B17 | `*.utils.ts` have sibling tests | `git diff --name-only` | no `*.utils.ts` changed or added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed $(git rev-parse 90f27b0…) --coverage --reporter=verbose` | 0 (28 files, 229 tests; names ConsentPanel.test.tsx, consent-panel.core.test.ts, oauth.core.test.ts) | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed $(git rev-parse 90f27b0…) --reporter=verbose` | 0 (30 files, 220 tests; names api/src/oauth/oauth.controller.test.ts) | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh $(git rev-parse 90f27b0…) apps/talos/api/src/oauth/oauth.core.ts apps/talos/site/src/components/organisms/consent-panel.core.ts` | 0 (138 mutants, 138 killed, 0 survived; score 100) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | R2.1 unknown client → Talos page, not the client | `it('never redirects an unknown client or an unregistered address, …')` at apps/talos/api/src/oauth/oauth.controller.test.ts:245; assertion `expect(unknownClient.headers.get('location')).toBe(\`${TEST_ISSUER}/oauth/consent?error=invalid_client\`)` at :253-255 | PASS |
| D02 | R2.1 unregistered redirect address → Talos page, not the client | same test; `expect(otherAddress.headers.get('location')).toBe(\`${TEST_ISSUER}/oauth/consent?error=invalid_redirect_uri\`)` at :261-263 | PASS |
| D03 | R2.1 malformed query → Talos page, not the client | same test; `state: 'x'.repeat(OVERLONG_STATE_LENGTH)` at :266, `…/oauth/consent?error=invalid_request` at :269-271 | PASS |
| D04 | R2.1 the error page explains the refusal and offers no link back | `it.each([...])('explains the refusal %s on the Talos page without asking the server'` at apps/talos/site/src/components/organisms/ConsentPanel.test.tsx:183; `expect(tree.container.querySelector('[role="alert"]')?.textContent).toBe(text);` at :201, `expect(tree.container.querySelector('a')).toBeNull();` at :202 | PASS |
| D05 | R2.1 an error page does not start a consent ceremony | same test; `expect(consent.served.optionsCalls()).toBe(0);` at :203 | PASS |
| D06 | R2.1 an unknown `error` code reads as the generic invalid message | `it.each(...)('reads %s as %s'` at apps/talos/site/src/components/organisms/consent-panel.core.test.ts:29, rows `['?error=invalid_request', 'consent.invalid']`, `['?error=constructor', 'consent.invalid']`; `expect(selectRefusalKey(search)).toBe(key);` | PASS |
| D07 | R2.1 a valid request still redirects to consent with its parameters | apps/talos/api/src/oauth/oauth.controller.test.ts:292-295, `expect(response.headers.get('location')).toBe(\`${TEST_ISSUER}/oauth/consent?${new URLSearchParams(parameters).toString()}\`)` | PASS |
| D08 | Edge (visual row 28): dropped connection or 5xx on options → connection failure and a retry that recovers | `it.each([...])('says the connection failed on %s, and retries on demand'` at ConsentPanel.test.tsx:207; `toBe('Connexion à Talos impossible. …')` at :230-232, `expect(consent.served.optionsCalls()).toBe(1);` at :239 | PASS |
| D09 | Edge: a 4xx on options still shows the invalid request | `[{ ...SETTLED, failureStatus: 499 }, 'invalid']` and `[{ ...SETTLED, failureStatus: 500 }, 'unreachable']` in consent-panel.core.test.ts:48-50; `expect(selectConsentView(progress)).toBe(view);` | PASS |
| D10 | R2.7 200-character name at 375 px | ConsentPanel.test.tsx:243 asserts only `classList.contains('break-words')`; layout needs a browser | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff 90f27b0...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' \| grep -nE '^\+.*(insert\(\|update\(\|delete\(\|onConflict\|transaction\()'` prints nothing (exit 1). The one module-level addition, `const REFUSAL_KEY_BY_ERROR: ReadonlyMap<string, ParseKeys> = new Map([...])` at consent-panel.core.ts:21, is a read-only lookup in the browser bundle, not per-instance state | PASS |

## Blocking findings

- none

## Non-blocking findings

- A02 — spec R2.1 says a bad client or address "never redirects", and `GET /oauth/authorize?client_id=no-such-client` now answers 302 to `https://talos.borso.fr/oauth/consent?error=invalid_client`; the target is Talos's own origin, so only the spec sentence needs to read "never redirects to the client".
- B07 — the test at oauth.controller.test.ts:245 and its `Held by:` line say "never redirects" while the test asserts a 302.

## Notes

- The « Retour vers {{clientName}} » link (ConsentPanel.tsx:69-71) has no `break-words`. With a 200×"A" name it may overflow the 480 px column at 375 px for as long as the leaving view shows (inferred from the markup, not probed). Should /visual-validation check the leaving view with the long name too?
- Visual row 28 adds a « Réessayer » button and a new message the spec does not name. The commit body calls it "a product call, decided by the author". CLAUDE.md sends an addition a user sees to the operator. Was it put to him in the pull request?
- `REFUSAL_KEY_BY_ERROR` (consent-panel.core.ts:21-24) writes `'invalid_client'` and `'invalid_redirect_uri'` by hand, apart from the API's `OAuthErrorCode`. Renaming a code in the API would compile, and the page would fall back to the generic message. The code travels in a URL, so the Hono client cannot type it. Should the codes live in `domain/`?

## Verdict: PASS
