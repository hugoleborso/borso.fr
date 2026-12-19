# Visual validation — Members of pragma, skull-king, talos and last-loop-lepin keep their accounts on one shared sign-in library

- Continues: [`visual-validation-2026-12-19-1720.md`](visual-validation-2026-12-19-1720.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: pragma http://localhost:5174/, skull-king http://localhost:5178/, talos http://localhost:5180/, last-loop-lepin http://localhost:5173/ (the main checkout's dev servers)
- Run at: 2026-12-19T17:45:12Z
- Tooling: agent-browser 0.45.0

Recheck of D1 and D2, and of the rows left UNVERIFIABLE (04, 05, 10, 23, 28, 29), on branch head `3dd587026`. Viewport 375 x 812 throughout. The skull-king passkey attempt ran with a CDP virtual authenticator (ctap2, internal, resident key, user verified) holding one fresh P-256 credential for `localhost` that no account knows. A Playwright `connectOverCDP` process held it on the agent-browser page. No database row was added.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 04 | Result | "Each app's API mounts one Better Auth instance built by a factory in `packages/shared/`." | none, no browser can see it | Engineering claim, which belongs to `/technical-validation` | UNVERIFIABLE |
| 05 | Result | "`@aws/dsql-lint` runs on every migration in pre-commit and CI" | none, no browser can see it | Engineering claim, which belongs to `/technical-validation` | UNVERIFIABLE |
| 10 | Use case 3 | A last-loop-lepin runner signs in with Google. The copied Google `sub` finds their account, same id, same registrations | Checked whether a Google client now exists locally | `GOOGLE_CLIENT_ID` is still read only from the environment (`apps/last-loop-lepin/api/src/auth/auth.environment.ts:8`), and the dev server starts without it. The copied account `google-sub-legacy-1` (`legacy.google@example.test`) is still in `accounts`. The previous run's test-route lookup stands, and the Google ID-token half still cannot run | UNVERIFIABLE |
| 23 | Edge | A token rotated before the switch is unknown to the new tables, so its replay revokes nothing | none | No pre-switch rotated token exists, and the old schema kept no history from which to rebuild one | UNVERIFIABLE |
| 28 | Error | A copied passkey with a wrong relying-party ID fails. The RP ID and origin of each app stay as they are | none new | Chromium refuses a credential for another RP ID before any request, so the server-side refusal cannot be driven from a browser. The production RP IDs cannot be seen from a dev server | UNVERIFIABLE |
| 29 | Error | A migration that DSQL rejects stops the preview deploy before prod | none | Deploy pipeline, not a browser surface | UNVERIFIABLE |
| D1 | Seen | pragma Account > Sign-in at 375 px shows assistant names whole, in en and fr | Signed in as `hugo`, `/account`, tab "Sign-in", read the "Connect an assistant" card. Then "Language" > FR, tab "Connexion", same read. Then the right-edge overflow scan | en: every name span has `white-space: normal`, `text-overflow: clip`, scrollWidth = clientWidth = 82. "Claude Code", "Mistral Vibe" and "GitHub Copilot" wrap onto two lines at the space, and "Gemini CLI" fits on one. fr: the same at 75 px, and "Gemini CLI" wraps too. The scan returned `[]` in both locales. The "Connected assistants" name "Claude Code" keeps its ellipsis but fits (182/182 en, 165/165 fr). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-19-1740/D1-pragma-assistant-names-en.png`, `.../D1-pragma-assistant-names-fr.png` | PASS |
| D2 | Seen | skull-king "Créer un compte" opens without the error of an earlier sign-in attempt | Home, "Compte", "Se connecter avec une clé d’accès" with the unknown key, then "Créer un compte". Edge cases: a registration whose request is aborted (`network route **/api/accounts/registration* --abort`), then the sheet closed and "Compte" reopened, then "Créer un compte" again | The sign-in shows the alert "La clé d’accès n’a pas été reconnue.". "Créer un compte" then opens with no `alert` node, only Nom, the colour group and the disabled button. The aborted registration shows its own error, "Quelque chose est passé par-dessus bord. Réessaie.". After closing, "Compte" reopens with no alert, and "Créer un compte" opens again with 0 alerts. Overflow scan `[]`, no page errors. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-19-1740/D2-skull-king-sign-in-error.png`, `.../D2-skull-king-register-after-failed-sign-in.png`, `.../D2-skull-king-register-own-error.png`, `.../D2-skull-king-reopened-account-sheet.png` | PASS |
| D3 | Seen | The skull-king account sheet, a `role="dialog"` `aria-modal="true"` sheet, closes on Escape | Home, "Compte", focus moved to a button inside the dialog, then `agent-browser press Escape`. The same with Escape pressed on the "Créer un compte" sheet during D2 | The dialog count stays 1 after Escape in both sheets. Only a press on the handle button closes the sheet. `Sheet.tsx` declares `aria-modal="true"` and handles no Escape key. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/better-auth-migration/docs/features/meta/shared-account-handling/validation/visual-validation-2026-12-19-1740/D3-skull-king-account-sheet-after-escape.png` | FAIL |

## Notes

- 04 and 05: these are under-the-hood engineering claims from the Result paragraph. No screen shows them. `/technical-validation` covers them.
- 10: last-loop-lepin still has a Google OAuth client only in production (`docs/knowledge/last-loop-lepin-google-sign-in-runs-only-in-prod.md`). Nothing changed since the previous report that makes `auth.api.signInSocial` with a real Google ID token runnable on a dev server. So the Google half stays unproven until a preview or prod sign-in. The copied account still holds no registration, so "same registrations" is still not shown.
- 23: proving this needs a refresh token rotated under the old server. The dev databases hold none, and the old schema keeps only the current hash, so none can be rebuilt.
- 28: the dev RP ID is `localhost` both before and after the switch. Chromium refuses a credential scoped to another RP ID before it sends any request. The production RP ID values are a CDK snapshot check.
- 29: a dev server cannot reach the preview deploy pipeline.
- D3: the account sheet is the skull-king sign-in and registration surface this feature reaches. It declares itself a modal dialog but Escape leaves it open, so a keyboard user must find the handle button to close it. This branch changes only `AccountSheet.tsx` (3 lines), not `Sheet.tsx`, so the defect predates the branch. It is still a defect on a screen this change reaches.

## Verdict: FAIL
