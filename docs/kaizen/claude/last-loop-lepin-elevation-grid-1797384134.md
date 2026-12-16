# Friction log of claude/last-loop-lepin-elevation-grid-1797384134

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-16 01:24] `elevgrid` the seeded track has no pointElevations, so the elevation tab shows only the unavailable message; I wrote the prod track into the local editions table with psql to see a profile (where: apps/last-loop-lepin/api/src/__test/test-seed.service.ts SAMPLE_GPX)
- [2026-12-16 01:43] `visual-validator` spec.md absent from the worktree after git reset --hard f73a62161; present only in the main checkout (where: docs/features/last-loop-lepin/elevation-grid-and-map-zoom-out/spec/spec.md)
- [2026-12-16 01:43] `visual-validator` printed Done with no matching button; the page switched to English anyway (where: agent-browser find role button click --name anglais)
- [2026-12-16 01:44] `visual-validator` Write to the brief's report_path in the main checkout was refused by the worktree isolation guard; report written to the worktree copy instead (where: Write docs/features/last-loop-lepin/elevation-grid-and-map-zoom-out/validation/visual-validation-2026-12-16-0139.md)
- [2026-12-16 01:53] `visual-validator` the brief and the previous report name /live as the live view; it renders the 404 page, and the live view shows on / once the race-down-to-one-survivor seed is loaded (where: http://localhost:5173/live)
- [2026-12-16 01:53] `visual-validator` timed out after 25000 ms while the page already had 2 to 5 role=tab elements that eval could read and click (where: agent-browser wait '[role=tab]' on http://localhost:5173/)
- [2026-12-16 01:53] `visual-validator` twice the page came back blank (no .leaflet-control-zoom-out, empty viewport screenshot) right after a reload and a click; 4 later fresh-browser runs of the same steps never reproduced it (where: agent-browser reload then wait '.leaflet-control-zoom-out' on / (live view))
