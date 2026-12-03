# Friction log of claude/sharp-faraday-kizueb

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-03 18:38] `hook:agent-after-route` apps/pragma/site/src/components/organisms/ConcertTicket.tsx changed before /route ran (where: Bash git merge --ff-only -q origin/main && sed -i 's/max-h-\[calc(100dvh-/max-h-[calc(100svh-/' apps/pragma/site/src/components/organisms/ConcertTicket.tsx && sed -i "s/max-h-\[calc(100dvh-/max-h-[calc(100)
- [2026-12-03 18:41] `technical-validator` coverage table printed 'All files 0' and 'Unknown% (0/0)' for a branch changing only site/src files (where: pnpm --filter @borso-app/pragma exec vitest run --project core --changed <base> --coverage)
- [2026-12-03 18:41] `technical-validator` HEAD moved from 8f8e42a0c to 1e16d7a4c (docs(meta) friction log commit) while round 1 was in progress (where: git rev-parse HEAD during review)
- [2026-12-03 18:42] `visual-validator` Seeded dev concert has posterUrl null and prize null, so the poster cap under validation never renders without mocking the API response (where: http://localhost:5174/api/concert-registrations/upcoming)
- [2026-12-03 18:42] `visual-validator` Claim depends on Safari's collapsing toolbar; headless Chromium has none, so svh and dvh resolve equal and the motion claim cannot be driven (where: docs/features/pragma/concert-ticket-stable-poster/spec/spec.md What a fan sees 1)
