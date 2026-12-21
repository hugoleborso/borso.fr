# Visual validation — Members of pragma, skull-king, talos and last-loop-lepin keep their accounts on one shared sign-in library

- Continues: [`visual-validation-2026-12-19-1740.md`](visual-validation-2026-12-19-1740.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: skull-king http://localhost:5178/ (the main checkout's dev server)
- Run at: 2026-12-19T17:52:21Z
- Tooling: agent-browser 0.45.0

Recheck of D3 on branch head `d3540e6b5`, with the rows left UNVERIFIABLE (04, 05, 10, 23, 28, 29) carried over. The served `Sheet.tsx` is byte-identical to the branch's (diffed against the main checkout). Viewport 375 x 812 throughout. Focus states were read from `document.activeElement` and the `[role=dialog]` nodes after each key press. The signed-in sheet used the seeded member Hugo, signed in through a CDP virtual authenticator (ctap2, internal, resident key, user verified) holding the key from `/tmp/skull-king-dev-member.json`, held by a Playwright `connectOverCDP` process. No database row was added.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 04 | Result | "Each app's API mounts one Better Auth instance built by a factory in `packages/shared/`." | none, no browser can see it | Engineering claim, which belongs to `/technical-validation` | UNVERIFIABLE |
| 05 | Result | "`@aws/dsql-lint` runs on every migration in pre-commit and CI" | none, no browser can see it | Engineering claim, which belongs to `/technical-validation` | UNVERIFIABLE |
| 10 | Use case 3 | A last-loop-lepin runner signs in with Google. The copied Google `sub` finds their account, same id, same registrations | Checked whether a Google client now exists locally | `GOOGLE_CLIENT_ID` is still read only from the environment (`apps/last-loop-lepin/api/src/auth/auth.environment.ts:8`). Nothing new makes the Google ID-token half drivable | UNVERIFIABLE |
| 23 | Edge | A token rotated before the switch is unknown to the new tables, so its replay revokes nothing | none | No pre-switch rotated token exists, and the old schema kept no history to rebuild one | UNVERIFIABLE |
| 28 | Error | A copied passkey with a wrong relying-party ID fails. The RP ID and origin of each app stay as they are | none new | Chromium refuses a credential for another RP ID before any request. The production RP IDs cannot be seen from a dev server | UNVERIFIABLE |
| 29 | Error | A migration that DSQL rejects stops the preview deploy before prod | none | Deploy pipeline, not a browser surface | UNVERIFIABLE |
| D3 | Seen | The skull-king account sheet, a `role="dialog"` `aria-modal="true"` sheet, closes on Escape with focus inside it, in the "Compte" view and the "Créer un compte" view. Every other way of closing it still works | Signed out: "Compte", focus "Se connecter avec une clé d’accès", Escape. "Créer un compte", focus the Nom input, type "Zoé", Escape. Again with focus on the colour "Ciel", Escape. Signed in as Hugo: "Compte", focus "Se déconnecter", Escape. Other ways: a click on the scrim from each of the three views, a real touch on the scrim (`scripts/phone.sh touch`), a passkey sign-in, a sign-out. Edge cases: Escape with no sheet open, reopening after an Escape | Every Escape took the dialog count from 1 to 0: "Compte" signed out, "Créer un compte" from the input and from a colour button, "Compte" signed in. After the signed-in Escape, Hugo is still signed in. Reopening after an Escape shows the sign-in view again with 0 alerts, so the draft is dropped. The scrim click closed all three views. The phone tap reported `isRealTouch: true`, every event on target, and 0 dialogs after. The passkey sign-in (`POST /api/accounts/sign-in` 200) closed the sheet, and so did the sign-out, which left the header without "Hugo". Escape with no sheet open changed nothing. No page errors, and the overflow scan returned `[]`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-19-1748/D3-account-sheet-open.png`, `.../D3-account-sheet-after-escape.png`, `.../D3-create-sheet-typing.png`, `.../D3-create-sheet-after-escape.png`, `.../D3-signed-in-account-sheet.png`, `.../D3-signed-in-after-escape.png`, `.../D3-phone-after-scrim-tap.png` | PASS |
| D4 | Seen | The skull-king account sheet keeps keyboard focus as a modal dialog should: focus moves into it on open, stays inside on Tab, and goes back to "Compte" on close | Home, focus "Compte", Enter, then Tab four times, reading `document.activeElement` after each. Then Escape | On open, focus stays on the "Compte" button behind the scrim. Tab reaches "Se connecter avec une clé d’accès" and "Créer un compte", then `BODY`, then "Ajouter un joueur" on the home screen under the scrim. Its focus ring shows through the scrim while the dialog is still open. After Escape, or after any close in D3, focus is on `BODY` or the background button, never on "Compte". `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/better-auth-migration/docs/features/meta/shared-account-handling/validation/visual-validation-2026-12-19-1748/D4-tab-leaves-account-sheet.png` | FAIL |

## Notes

- 04 and 05: these are engineering claims from the Result paragraph. No screen shows them. `/technical-validation` covers them.
- 10: last-loop-lepin still has a Google OAuth client only in production (`docs/knowledge/last-loop-lepin-google-sign-in-runs-only-in-prod.md`). The Google half stays unproven until a preview or prod sign-in.
- 23: proving this needs a refresh token rotated under the old server. The dev databases hold none, and the old schema keeps only the current hash.
- 28: the dev RP ID is `localhost` before and after the switch. The production RP ID values are a CDK snapshot check.
- 29: a dev server cannot reach the preview deploy pipeline.
- D4: seen while proving D3, on the same sheet. `Sheet.tsx` declares `aria-modal="true"`, which tells a screen reader the page behind is out of reach. Yet the keyboard walks into that page. A keyboard user who opens "Compte" and presses Tab twice past the last button lands on hidden home-screen controls under the scrim. On close they lose their place, because focus drops to `body` instead of the button that opened the sheet. The same `Sheet` atom backs the pirate, entry-correction and share sheets, so they likely share this, but only the account sheet was driven here (inferred from the shared component). The defect predates the Escape fix and is not caused by it.

## Verdict: FAIL
