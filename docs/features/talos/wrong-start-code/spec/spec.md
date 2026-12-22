# A wrong start code says « Code incorrect »

## Goal

On `/login`, before the first passkey exists, the owner types the start code. A wrong one shows « Passkey refusée », so he looks for a passkey problem when he mistyped the code. It must show « Code incorrect », and a refused passkey must keep « Passkey refusée ».

Who it is for: the owner, on the PWA.

## Evidence

Measured on 2026-12-22 on the local dev server.

- `POST /api/auth/registration/options` with `{"code":"nope"}` answers 401 and `{"error":"Code de démarrage invalide."}`.
- The screen then shows « Passkey refusée ».
- A refused passkey answers 401 too (`passkey-verification-failed` in `apps/talos/api/src/helpers/errors/talos-error.types.ts`), so the status alone cannot tell the two apart. The request that failed can: only the registration options request carries the start code.

## Data shape

`AuthFailure`, in the site: `{ request: 'registration-options' | 'passkey', status: number }` when the API answered with a failure, `'prompt-cancelled'` when the browser reports a dismissed passkey prompt (`NotAllowedError` or `AbortError`), `'unanswered'` for anything else. The API and its answers do not change.

## Behaviours

1. A wrong start code (401 on the registration options) shows « Code incorrect ».
2. A start code longer than the 200 characters the API accepts (400 on the registration options) shows « Code incorrect ».
3. A passkey the API refuses (400 or 401 on a verification) shows « Passkey refusée », both when creating the first passkey and when signing in.
4. A registration refused because a passkey was created meanwhile (403) shows « Connexion impossible ». It showed « Code incorrect », though the code was right or never checked.
5. A cancelled passkey prompt still shows « Passkey annulée », and any other failure the API answers, such as too many attempts (429), still shows « Connexion impossible ».
6. A connection that drops before the API answers shows « Connexion impossible ». It showed « Passkey annulée », though nobody cancelled anything. The first browser check of this branch measured it.

## Out of scope

- The texts themselves, which exist already.
- The API's statuses and messages.
- The toast of « Réglages » when adding a passkey fails.
