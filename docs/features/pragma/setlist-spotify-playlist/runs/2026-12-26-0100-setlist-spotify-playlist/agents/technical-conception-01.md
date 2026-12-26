---
status: done
summary: The plan maps every decision of the ratified spec and its three ADRs to files and blueprints, in eight implementation slices, with no open question.
artifacts:
  - docs/features/pragma/setlist-spotify-playlist/plan/plan.md
  - docs/adr/2026-12-26T0053-pragma-keeps-the-band-spotify-refresh-token-in-a-blocked-table.md
  - docs/adr/2026-12-26T0054-pragma-connects-spotify-with-the-authorization-code-flow.md
---

# technical-conception-01

The plan is written and the implementation can start. No answer is needed from the operator.

## What the plan found in the live workspace

- Four files the spec names for an update sit at the 300-line cap of `.oxlintrc.json` (measured with `wc -l`): `setlists.controller.ts`, `songs.service.ts`, `songs.repository.ts` and `cdk/lib/stack.ts`. The export route, the pass and the claim land in new files of the same slices.
- `docs/operator-backlog/pragma-spotify-credentials.md` already exists on the branch. The spec lists it as new. The plan updates it, because the parameter exists since 2026-12-26 and only the redirect address is left.
- No `.core.ts` of pragma imports `node:crypto`. The signed `state` lands in a `.utils.ts`, as `realtime-ticket.utils.ts` does.
- Three tests decide where a new slice and route are declared: tool coverage, stale-scope coverage and derived read roots. The plan lists the edits each asks for. Those edits were not run on a stub.

## What the plan decided where the spec was silent

Each is listed under *Open questions / unknowns* of the plan, as decided.

- Nothing more shows on the Band tab after a declined or failed return from Spotify.
- `unavailable` also covers a stage with no redirect address, so a preview does not offer "Connecter".
- A lookup answered during an export that ends in 502 is kept.
- The count under the title shows only on a setlist that has a playlist.
- The icon button shows for a playlist of an account that is no longer connected.

## Gates run on the base

- Gate 1 on the files that exist: 6 files, 120 tests passed.
- Gate 2 on `songs.controller.test.ts`: 22 tests passed.
- Gate 3, `pnpm build`: built in 10.11 s.
- Spotify's reference was read for two calls on 2026-12-26: `PUT /v1/playlists/{id}` takes `name`, and `PUT /v1/playlists/{id}/items` takes `uris` in the body, 100 at most.
