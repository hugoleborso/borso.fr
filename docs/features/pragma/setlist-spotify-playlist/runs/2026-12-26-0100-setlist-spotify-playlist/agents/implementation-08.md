---
status: done
summary: The glossary, the invariants, the knowledge entry, the operator backlog and the two ADRs now describe the Spotify playlist export as it is built.
artifacts:
  - apps/pragma/VOCABULARY.md
  - apps/pragma/api/src/spotify/INVARIANTS.md
  - apps/pragma/api/src/setlists/INVARIANTS.md
  - apps/pragma/api/src/songs/INVARIANTS.md
  - docs/knowledge/spotify-credentials-for-pragma.md
  - docs/operator-backlog/pragma-spotify-credentials.md
  - docs/adr/2026-12-26T0053-pragma-keeps-the-band-spotify-refresh-token-in-a-blocked-table.md
  - docs/adr/2026-12-26T0054-pragma-connects-spotify-with-the-authorization-code-flow.md
next:
  kind: validate
---

# implementation-08

Slice 8 is done. No answer is needed from the operator. One operator step is left after the merge: register `https://pragma-music.fr/api/spotify/callback` at Spotify.

## Choices the plan did not spell out

- The token invariant is two rules, one for the connection and one for the export, because two different tests hold them.
- The glossary's "Band tab" entry said the account page comes last. It now names the Spotify connection last, as the screen does.
- The knowledge entry said that local work with no credential falls back to a search. The dev server now uses the fake Spotify, so that section was rewritten. The entry is also printed when a file of `api/src/spotify/` is edited.
- The parameter `/pragma/spotify-credentials` was read back with `aws ssm describe-parameters`. It is a `SecureString` in `eu-west-3`, written on 2026-12-26.

## Unknown

- Whether an approval given under the old client secret survives a rotation of that secret. The knowledge entry says so.

## Gates

- `scripts/check-vocabulary-paths.sh` and `scripts/check-knowledge-triggers.sh` pass.
- The plan's two `grep` checks pass: no stale sentence in the knowledge entry, and `accepted` in both ADRs.
- The four test files the new invariants name: 70 tests passed.
- The changed-files test runs and the mutation run found nothing to run, because only Markdown changed. oxlint and oxfmt have no file to read, for the same reason.
