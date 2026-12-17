# Visual validation — Replay a finished edition's race from Archives

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/ seeded with `race-finished`
- Run at: 2026-12-16T02:22Z, on 513ba1a54
- Tooling: agent-browser 0.45.0, viewport 375 × 812
- Recheck of [`visual-validation-2026-12-16-0214.md`](./visual-validation-2026-12-16-0214.md), rows 05, 06 and 13

Not independent, for the reason the previous report gives.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 05 | Happy 4 | Map markers move while it plays | seek to 30 min, list Leaflet markers | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-16-0214/10-map-mid-loop1.png`; markers "Alice · loop 1 · 50%", "Bob · loop 1 · 50%", "Carla · loop 1 · 50%" | PASS |
| 06 | Happy 4 | The Feed tab lists only events up to the cursor, once each | Feed tab at the end | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-16-0214/04-feed-at-end.png`; "13:55 Bob drops out on loop 4", "11:55 Carla drops out on loop 2", "10:25 Dan drops out on loop 1", once each | PASS |
| 13 | B10 | Picking a runner still focuses them | tap Bob's marker | the focus card switched to "Bob's sheet" | PASS |

## Verdict: PASS
