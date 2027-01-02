---
status: done
summary: A game too large for one socket frame sends each phone a short notice, and a phone that holds an older revision reads the game again.
artifacts:
  - apps/skull-king/api/src/realtime/broadcast-message.core.ts
  - apps/skull-king/api/src/realtime/broadcast.service.ts
  - apps/skull-king/api/src/realtime/INVARIANTS.md
  - apps/skull-king/site/src/lib/game-view.core.ts
  - apps/skull-king/site/src/lib/game-cache.core.ts
  - apps/skull-king/site/src/lib/game-socket.hook.ts
  - apps/skull-king/site/src/lib/game-socket.hook.test.tsx
  - apps/skull-king/VOCABULARY.md
next:
  kind: validate
---

Notes for the next slices:

- `useOptimisticGameWrite` cancels the reads under way in `onMutate`, so a tap
  drops the read a notice started. An accepted write brings the newer game
  itself. A failed one brings nothing, so the phone stays behind until slice 4
  invalidates the game in `onError`.
- Above the limit, the author's phone also reads the game once more, because its
  notice leaves before the answer to its write.
- Any write's wide event now carries `broadcast.message`, `game` or
  `game-changed`, when a socket is configured.

Message sizes at round 10 with the expansion, measured on games played through
the API with 16-letter names and no bonus: 30,574 bytes at 8 players, 34,261 at
9, 130,093 at 35 and 148,524 at 40. Thirty-five players therefore stay just
under 128 KB (131,072) with these names, where the plan's stub read 132,660.

Checked: 90 core tests with the coverage threshold met and 87 API tests on the
changed files, type check and lint. The test of a notice that overtakes the
first read fails when the hook no longer cancels that read. No screen was
opened, because this slice changes none. No message went through a real API
Gateway socket.
