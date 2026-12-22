# Technical validation — Two modules Archipel shares with borso-fr and Last Loop Lépin

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design (Tier 1); files taken from the diff
- Branch: claude/festive-knuth-c5cowa
- Base: 7ff679497accb12bf7a0d5a83a3b62c081f686cd
- Run at: 2026-12-22T21:54:37Z
- Round: 1
- Reviewed: 72df53d996fdd48d6c928ddbcd07a547e603245a
- Touched workspaces: @borso/shared, @borso-app/borso-fr, @borso-app/last-loop-lepin, @borso-app/pragma, @borso/infra, @borso/shared-infra, repository scripts

Scope: `apps/archipel/` and `docs/features/archipel/` are out of scope by the spec and were not reviewed here. They were read only to check which application passes the new options. The base is the `main` commit merged by e526ce6a3, so the three-dot diff holds none of what that merge brought.

1 use case routed to /visual-validation (the position of the Google button on the screen); out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Goal, Behaviour 1 | The generator moves to `packages/shared/` with its arithmetic unchanged | packages/shared/random/seeded-generator.utils.ts:18 | `export function mulberry32(seed: number): RandomDraw {`. The body and its six constants match `git show <base>:apps/borso-fr/site/src/art/mondrian/painting.utils.ts` line for line; only the return type gained the alias `RandomDraw = () => number` | PASS |
| A02 | Behaviour 1 | borso-fr imports it, with the same seeds for layout, colour and title | apps/borso-fr/site/src/art/mondrian/painting.utils.ts:176, :230, titles.utils.ts:110 | `mulberry32(seed)`, `mulberry32(seed ^ COLORIZE_SEED_MIX)`, `mulberry32(seed ^ TITLE_SEED_MIX)`; the diff changes only imports, the moved function and a blueprint marker | PASS |
| A03 | Goal, Behaviour 2 | The Google button module moves to `packages/shared/`, and Last Loop Lépin imports it | apps/last-loop-lepin/site/src/components/organisms/GoogleSignInButton.tsx:3 | `import { mountGoogleSignInButton } from '@borso/shared/account-handling/google-identity';`. The import is the only changed line of the component | PASS |
| A04 | Behaviour 2 | Theme and narrower width are options, capped at 400 px, with the old values as defaults | packages/shared/account-handling/browser/google-identity.adapter.ts:137-146 | `theme: mount.theme ?? 'outline'`, `width: Math.min(mount.width ?? WIDEST_BUTTON_PIXELS, WIDEST_BUTTON_PIXELS)` | PASS |
| A05 | Behaviour 2 | Only Archipel passes the options | apps/last-loop-lepin/site/src/components/organisms/GoogleSignInButton.tsx:22 | `{ clientId, locale: i18n.language, onCredential },`. `grep mountGoogleSignInButton apps` finds one other caller, `apps/archipel/.../GoogleButton.tsx:20` | PASS |
| A06 | Behaviour 3 | The credential goes to the same route | apps/last-loop-lepin/site/src/components/organisms/SignInPanel.tsx:60, site/src/lib/queries/auth.ts:57 | `signInWithGoogle({ credential }, …)` then `api.api.auth.google.$post({ json: { credential: variables.credential } })`. The branch changes neither file | PASS |
| A07 | Behaviour 4 | Account e-mails are off unless an application gives a sender | packages/shared/account-handling/account-handling.core.ts:95, :107 | `...(sendAccountEmail === undefined ? {} : {…})` and `if (sendAccountEmail === undefined) return {};` | PASS |
| A08 | Behaviour 4 | The anonymous account is off unless asked for | packages/shared/account-handling/account-handling.adapter.ts, `buildAnonymousPlugin` | The plugin is a separate builder, and `is_anonymous` a separate `anonymousUserColumns()`; `authUserBaseColumns()` is unchanged. Only `apps/archipel` calls `buildAnonymousPlugin` | PASS |
| A09 | Behaviour 4 | The options of the four other applications stay the same | packages/shared/account-handling/account-handling.core.ts:91 | `disableSignUp: settings.allowsPasswordSignUp !== true`. None of talos, skull-king, pragma or last-loop-lepin sets `allowsPasswordSignUp` or `sendAccountEmail`. Measured: the base and HEAD versions of `buildBetterAuthOptions`, given settings shaped like each of the four, returned deeply equal objects | PASS |
| A10 | Behaviour 5 | Pragma keeps `qrcode.react` 4.2.0 through the catalogue | pnpm-workspace.yaml:63, apps/pragma/package.json:70 | `qrcode.react: '4.2.0'` and `"qrcode.react": "catalog:"`; the lockfile resolves `4.2.0(react@19.3.1)` before and after | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed files outside apps/archipel>` | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP '\bany\b'` and a grep for other `as` forms on the changed files | Matches are prose, test titles and one import alias (`Function as CfFunction`); no type use | PASS |
| B03 | Standards checklist, every `reviewer` bullet | Read in full: the changed sources of borso-fr, last-loop-lepin, `packages/shared` and the changed parts of `infra/` | No finding | PASS |
| B04 | Every `*.utils.ts` has a sibling test | `find` over borso-fr, last-loop-lepin, `packages` and `infra` | No file without one | PASS |
| B05 | Type check, unused code, shared-package admission | `typecheck` of shared, borso-fr, last-loop-lepin, pragma, talos, skull-king; `knip`; `check-shared-package-admission.ts` | exit 0 for each | PASS |

## C. Tests pass

`<base>` is 7ff679497accb12bf7a0d5a83a3b62c081f686cd.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <base> --coverage --reporter=verbose` (6 files, 58 tests, among them `seeded-generator.utils.test.ts`, `google-identity.adapter.test.ts`, `account-handling.core.test.ts`; 100% coverage) | 0 | PASS |
| C02 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr exec vitest run --changed <base> --coverage --reporter=verbose` (4 files, 86 tests, among them `painting.utils.test.ts`, `titles.utils.test.ts`; 100% coverage) | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed <base> --coverage --reporter=verbose` (5 files, 42 tests, among them `GoogleSignInButton.test.tsx`, `account-handling.adapter.test.ts`) | 0 | PASS |
| C04 | @borso-app/last-loop-lepin e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C05 | @borso/infra | `pnpm --filter @borso/infra exec vitest run --changed <base> --reporter=verbose` (`cf-host-routing-function.test.ts`, 18 tests) | 0 | PASS |
| C06 | @borso/shared-infra | `pnpm --filter @borso/shared-infra exec vitest run --changed <base> --reporter=verbose` (`shared-stack.test.ts`, 46 tests) | 0 | PASS |
| C07 | scripts | `pnpm exec vitest run scripts/mutate-changed.test.ts --reporter=verbose` (12 tests) | 0 | PASS |
| C08 | Lockfile change | `pnpm --filter <pkg> exec vitest run --project core` for last-loop-lepin (1691 tests), pragma (4971), skull-king (654), talos (1540), banana-rush and borsouvertures | 0 each | PASS |
| C09 | Mutation | `scripts/mutate-changed.sh <base> packages/shared apps/borso-fr apps/last-loop-lepin` (6 files, score 100, 0 survived) | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: the generator gives the same sequence for a seed | `it('produces the same reference sequence it has always produced')` at packages/shared/random/seeded-generator.utils.test.ts:14; `toStrictEqual([0.5445726229809225, 0.8161922292783856, …])`, the values the base test held | PASS |
| D02 | 1: the same picture for the same seed | `it('paints the same canvas the seed has always painted')` at apps/borso-fr/site/src/art/mondrian/painting.utils.test.ts:279, `expect(generateLayout({ seed: SAMPLE_SEED, complexity: 6 })).toStrictEqual([`; and `it('paints the same colours the seed has always painted')` at :494 | PASS |
| D03 | 1: the same title for the same seed | `it('names the composition in French, in the colour covering the most canvas')` at apps/borso-fr/site/src/art/mondrian/titles.utils.test.ts:118; `.toBe('Un souffle soudain en cobalt')` | PASS |
| D04 | 2: text, light theme and 400 px width by default | `it('initialises the client and renders the button, handing each credential on')` at packages/shared/account-handling/browser/google-identity.adapter.test.ts; `theme: 'outline'` :85, `text: 'continue_with'` :87, `width: 400` :91 | PASS |
| D05 | 2: the button takes the language of the page | Same file, `locale: 'fr'` :90 and `objectContaining({ theme: 'outline', locale: 'en' })` :128 | PASS |
| D06 | 2: theme and narrower width as options, never above 400 px | `it('renders the dark button at the width the app asks, never wider than Google allows')`; `{ theme: 'filled_black', width: 295 }` :197, and `width: 400` for a request of 900 :202 | PASS |
| D07 | 2: only Archipel passes the options | **structural:** apps/last-loop-lepin/site/src/components/organisms/GoogleSignInButton.tsx:22 passes `clientId`, `locale` and `onCredential` alone | PASS |
| D08 | 3: the credential Google returns is handed on unchanged | Same adapter test, `expect(onCredential).toHaveBeenCalledWith('signed-jwt')` :99 | PASS |
| D09 | 3: it is sent to the same route | **structural:** apps/last-loop-lepin/site/src/lib/queries/auth.ts:57 `api.api.auth.google.$post({`, a file the branch does not change. See Notes for the probe | PASS |
| D10 | 4: the options of an application that asks for nothing new stay the same | `it('verifies and hashes passwords in the app format, within its length bounds')` at packages/shared/account-handling/account-handling.core.test.ts:95, an exact `toEqual` with `disableSignUp: true` :99; `it('turns password sign-in off for an app with no password')` :169 | PASS |
| D11 | 4: account e-mails are off unless asked for | `it('sends no account e-mail and asks for no verification unless the app gives a sender')` :106; `expect(options.emailVerification).toBeUndefined()` :108, `sendResetPassword).toBeUndefined()` :109 | PASS |
| D12 | 4: the anonymous account is off unless asked for | **structural:** packages/shared/account-handling/account-handling.core.ts `plugins: settings.plugins`, so an application gets only the plugins it lists | PASS |
| D13 | 5: Pragma keeps `qrcode.react` 4.2.0 | **structural:** pnpm-workspace.yaml:63 pins the exact version `'4.2.0'` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | No write path in scope | Does the diff outside `apps/archipel/` write to a database or keep server state? | `git diff <base>...HEAD --name-status` outside `apps/archipel/` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The two module-level maps of google-identity.adapter.ts, `pendingScriptByUrl` and `initializedIdentityByClientId`, live in one browser page and moved unchanged | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- `docs/knowledge/stryker-reuses-a-verdict-only-after-a-dry-run.md:42-46`, added by this branch, says `scripts/mutate-changed.sh` "writes a marker after a batch passes" and skips the batch when the marker matches. The script at HEAD has no marker: a grep for `marker` finds nothing, and its resume mechanism is Stryker's incremental file plus shards. The sentence is false. No `reviewer` bullet covers a knowledge entry, so it is a note, but a hook prints this entry to agents.
- No committed test covers the wiring from the Last Loop Lépin button to its route (D09). A throwaway probe rendered `SignInPanel` in French and in English with a fake Google library and a fake `fetch`. Both passed: the button received `outline`, 400 and the page's language, and the credential was sent as `POST …/api/auth/google` with body `{"credential":"signed-jwt"}`. The probe was deleted. A real Google sign-in was not run; the spec puts it out of scope.
- The spec is incomplete against the shared code of the branch. It does not name `seedFromText` and `shuffleWithDraw`, which only Archipel uses, nor the `allowsPasswordSignUp` option, which is off by default.
- Neither does it name the changes outside `packages/shared/` and the applications: the SES identity and DKIM records in `infra/shared/lib/shared-stack.ts`, `archipel` in the preview host-routing function, and `scripts/mutate-changed.sh`, where `MOST_SHARDS` goes from 16 to 48 and files the shards already mutate are not mutated again. Their tests pass (C05 to C07). Does the Archipel spec cover them? This review did not read it.
- `vite build` of borso-fr and last-loop-lepin both exit 0 with the shared imports.

## Verdict: PASS
