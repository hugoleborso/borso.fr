# Friction log of claude/sharp-faraday-kizueb

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-03 18:38] `hook:agent-after-route` apps/pragma/site/src/components/organisms/ConcertTicket.tsx changed before /route ran (where: Bash git merge --ff-only -q origin/main && sed -i 's/max-h-\[calc(100dvh-/max-h-[calc(100svh-/' apps/pragma/site/src/components/organisms/ConcertTicket.tsx && sed -i "s/max-h-\[calc(100dvh-/max-h-[calc(100)
- [2026-12-03 18:41] `technical-validator` coverage table printed 'All files 0' and 'Unknown% (0/0)' for a branch changing only site/src files (where: pnpm --filter @borso-app/pragma exec vitest run --project core --changed <base> --coverage)
- [2026-12-03 18:41] `technical-validator` HEAD moved from 8f8e42a0c to 1e16d7a4c (docs(meta) friction log commit) while round 1 was in progress (where: git rev-parse HEAD during review)
- [2026-12-03 18:42] `visual-validator` Seeded dev concert has posterUrl null and prize null, so the poster cap under validation never renders without mocking the API response (where: http://localhost:5174/api/concert-registrations/upcoming)
- [2026-12-03 18:42] `visual-validator` Claim depends on Safari's collapsing toolbar; headless Chromium has none, so svh and dvh resolve equal and the motion claim cannot be driven (where: docs/features/pragma/concert-ticket-stable-poster/spec/spec.md What a fan sees 1)
- [2026-12-03 18:50] `technical-validator` brief's report_path technical-validation-2026-12-03-1849.md sorts before the earlier round-2 report technical-validation-2026-12-03-1850.md already in the folder (Run at 18:43) (where: docs/features/pragma/concert-ticket-stable-poster/validation/)
- [2026-12-03 18:50] `visual-validator` on pragma's public page at http://localhost:5174/ the concert read went out as GET /api/concert-registrations/upcoming and network route mocked it directly (where: docs/knowledge/agent-browser-cli-quirks.md 'A routed read inside pragma's read-batch')
- [2026-12-03 18:50] `visual-validator` spec says the hour reaches 34 px at 430 px wide; computed font-size is already 34px at 419 px (where: concert-ticket-stable-poster spec.md result 5)
- [2026-12-03 18:50] `visual-validator` svh vs dvh toolbar behaviour cannot be driven: headless Chromium reports 100svh = 100dvh = 812px (where: concert-ticket-stable-poster spec.md result 1-2)
- [2026-12-03 18:51] `visual-validator` the routed mock stopped applying (seeded concert with no poster rendered) until agent-browser close and reopen (where: agent-browser network route after a registration submit on http://localhost:5174/)
