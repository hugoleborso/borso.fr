# Visual validation — Talos no longer serves its remote MCP connector

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5180/ (API on http://localhost:3009)
- Run at: 2026-12-22T01:04:00Z
- Tooling: agent-browser 0.45.0

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| B1 | Behaviours | The API has no route at `/mcp`, `/oauth/*`, `/.well-known/*` or `/api/oauth/*`. Each answers 404, with a session or without one | `curl` 17 method and path pairs on port 3009, each with and without the seeded cookie | All 34 answers are 404 with the body `404 Not Found`. The base commit a28304e8f answers 401 on `POST /mcp` | PASS |
| B3a | Behaviours | `/api/agent/*` keeps its routes, inputs, answers and the three tokens | Ran the base commit's API beside the branch's, on the same database. Sent 15 reads per token to both, including a missing parameter and an absent slug, plus `/sql` and an invalid `/changes` | Identical statuses and bodies for `lecture`, `build` and `mac` once timestamps are masked. No token answers 401 `jeton invalide`. On the branch alone, a valid `document.write` answers 200 with each token | PASS |
| B3b | Behaviours | `GET /api/agent/context` returns the same text, byte for byte | Compared both APIs, default budget and `budget=2000` | 6740 and 5234 bytes, equal except the generation time in the heading, which changes on every call | PASS |
| B3c | Behaviours | The documents `talos/*` and the states `mcp-runs.*` stay readable there | Added `talos/vocal` and `mcp-runs.11111111-…` with `psql`, then read them with the three tokens | 200 with the stored content: `Réponds en deux phrases.` and `{"resultat":"fait"}` | PASS |
| B4a | Behaviours | Passkey registration works as before | Virtual authenticator over CDP. Registered from `/login` with the start code, then a second passkey from « Réglages » | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0104/B4-two-passkeys.png` | PASS |
| B4b | Behaviours | Passkey removal works as before | Removed one of two passkeys | Toast « Passkey retirée », `/api/auth/passkeys` goes from 2 items to 1. With one passkey left, no « Retirer » button is offered | PASS |
| B4c | Behaviours | Sign-out works as before | Clicked « Se déconnecter » | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0104/B4-signed-out.png`, and `/api/today` then answers 401 | PASS |
| B4d | Behaviours | Sign-in works as before | Clicked « Se connecter avec une passkey » | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0104/B4-signed-in-again.png`, session `signedIn: true` | PASS |
| B4e | Behaviours | The session cookie works as before | Read the cookie after sign-in | `talos_session`, HttpOnly, SameSite Strict, path `/`, 30 days | PASS |
| B4f | Behaviours | A session opened before the deployment stays open | Sent one stored session cookie to the base API, then to the branch API | Both answer `{"signedIn":true,…}` | PASS |
| B5a | Behaviours | « Réglages » shows « Scan », the passkeys, the notifications and the sign-out, in that order | Opened `/settings` at 1280, 375 and 320 px, and in dark mode at 375 | Headings are Scan, Passkeys, Notifications, Session at each width, and no element passes the right edge. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0104/B5-settings-375.png` | PASS |
| B5b | Behaviours | Never « Assistants connectés » | Searched the page text at each width | No match. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0104/B5-settings-1280.png` | PASS |
| B6a | Behaviours | `/oauth/consent` leads a signed-in owner to « Jour » | Opened it with `client_id` and `redirect_uri` parameters, and an unknown address | Both end on `/`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0104/B6-consent-signed-in.png` | PASS |
| B6b | Behaviours | Otherwise the sign-in page | Opened both addresses without a session | Both end on `/login`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0104/B6-consent-signed-out.png` | PASS |
| B7a | Behaviours | A decision on a proposal still fires the routine | Ran the branch API with a stub routine address, then clicked « Accepter » on « Relancer Alice sur le devis » | The stub received one POST, `proposition: etat/propositions/2026-12-22-relance-acme`, and the run appears first. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0104/B7-runs-after-decision.png` | PASS |
| B7b | Behaviours | « Lancements » still lists every stored run, those the connector started included | Added two `message` runs (one with no address and a long subject) and one `proposition` run with `psql`, then opened `/runs` at 375 px | All three are listed, nothing is clipped. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0104/B7-runs-375.png` | PASS |
| B8a | Behaviours | The service worker keeps `/api/auth/` and `/api/push/` out of its cache | Registered `/sw.js` by hand, read `/api/auth/passkeys` and `/api/push/public-key` (both 200), then listed the caches | Neither path is in `talos-v3-data`. With the server stopped, `/api/auth/passkeys` is a network error | PASS |
| B8b | Behaviours | It serves the other reads and screens as before | Same worker, then stopped the server | `/api/today`, `/api/todos` and `/api/routine/runs` answer 200 from the cache, and a navigation still gets the app shell. Back online, `/oauth/consent` leads to « Jour »: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0104/B8-consent-under-worker.png` | PASS |
| R1 | Reachability | Each list has a way to create its records | Followed « Ajouter » for passkeys and a decision for runs | Rows B4a and B7a | PASS |

## Notes

- Not given a row, because no browser can show them: B2, B9, B10 and the production base URL in B4. They belong to `/technical-validation`.
- B1 was checked on the API itself. How CloudFront answers `https://talos.borso.fr/mcp` can only be seen after the deployment, since talos has no preview.
- B7a used a stub, because no routine address is configured locally. The real routine was not called.
- B8 ran on the Vite dev server, where the app does not register its worker, so I registered it by hand. The offline check covers the shell and the reads, not a full offline render of a built app.
- Outside the spec: a wrong start code on `/login` shows « Passkey refusée », although the catalogue has « Code incorrect ». The API answers 401 and the site keeps « Code incorrect » for 403. This branch does not touch either side.
- The rows and the passkey I added were deleted, and the decision was cancelled. The local database keeps the events those writes recorded.

## Verdict: PASS
