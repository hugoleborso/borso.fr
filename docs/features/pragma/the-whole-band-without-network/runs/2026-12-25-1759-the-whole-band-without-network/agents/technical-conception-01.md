---
status: done
summary: The plan maps every behaviour of the spec to code in twelve slices, and settles the hand-over of the old outbox and the sparing of unchanged lists by measurement, while a restart on WebKit stays unverified until CI runs it.
artifacts:
  - docs/features/pragma/the-whole-band-without-network/plan/plan.md
---

- **Hand-over of the old outbox:** measured in Chromium with an interruption. Four changes left once, in order, under their old keys.
- **Restart on WebKit:** unverified. No WebKit is on this machine. The same restart holds in Chromium. Slice 3 adds a WebKit run in CI, and an installed app on an iPhone stays a gap.
- **Unchanged list inside `/api/read-batch`:** measured on the real router with Hono's `etag()`. 57 characters instead of 448,527.
- **For the implementers:** the six library traps T1 to T6 of the plan. The first one stops the queue for good if a mutation function awaits `utils.refetch()`, which the ADR's prototype did.
- **For the main session:** push after slice 3, and read the WebKit result before slice 5.
