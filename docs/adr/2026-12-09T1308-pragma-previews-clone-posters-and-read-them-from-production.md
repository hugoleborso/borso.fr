# ADR-2026-12-09T1308: pragma previews clone concert posters and read them from the production uploads bucket

- **Status:** proposed
- **Date:** 2026-12-09
- **Deciders:** Hugo Borsoni
- **Tags:** concert-ticket-poster-fills, cdk, data, previews

## Context

A pragma preview clones the production schema ([ADR-2026-08-09T1654](./2026-08-09T1654-pragma-previews-clone-production.md)), but it nulls `session.poster_s3_key`, because the poster object lives in production's uploads bucket and the preview's own bucket answers 404 for it. So every preview shows the next concert's ticket without its poster. The operator asked to test the poster ticket on the preview of PR #475 and saw it posterless. He then said he does not want previews to drop the poster data. Takes already faced the same gap, and [ADR-2026-10-29T1115](./2026-10-29T1115-pragma-previews-clone-takes-and-read-their-audio-from-production.md) closed it by granting the preview read access to `take/*` in production's bucket and falling back to it when the own bucket lacks a key. A poster is signed through the same `mintChartGetUrl` path. The clone copies rows with `ON CONFLICT DO NOTHING`, so a row already cloned with a null key keeps it.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | The operator reviews the public concert page on a preview, and a ticket without its poster is not what fans see | `GET /api/concert-registrations/upcoming` on a new preview returns a `posterUrl` that loads |
| Reach into production data | author | high | A preview must never write to or widen access to production beyond what it shows | The API role's statements on `pragma-prod-uploads` in the synthesized template |
| Moving parts | author | medium | A deploy step that can fail blocks every preview | Count of new jobs, resources and code paths |

## Decision

**Clone the poster key and read the poster from production when the preview's bucket lacks it.** The stack stops nulling `session.poster_s3_key`. The preview API's one `s3:GetObject` statement on `pragma-prod-uploads` now covers `poster/*` beside `take/*`. `canReadFromProductionBucket` accepts a `poster/` key, so `mintChartGetUrl` asks the own bucket first and signs against production only when the key is not there. It reuses the takes mechanism whole, with no new job and no write access.

## Consequences

- `+` A new preview shows each concert's real poster, so the public page is reviewed as fans see it.
- `+` Production is unchanged: without `PRODUCTION_UPLOADS_BUCKET` the read path is the same as before.
- `-` A preview created before this change keeps its null poster keys, because the clone does not overwrite a row it already copied. Only a new preview, or a poster uploaded on the preview, carries one.
- `-` Each read of `/upcoming` on a preview costs one `HeadObject` before the signature. On production nothing changes.
- `-` A preview that replaces or removes a cloned poster deletes the key in its own bucket only. The production object stays, as for takes.
- `~` Avatars stay nulled. Un-nulling them is the same change on `avatar/*`, and nobody asked for it.

## Alternatives considered

### Option A — clone the key, read posters from production (chosen)

- **Raised by:** author
- **Summary:** As in the decision.
- **Strengths:**
  - Real posters on every new preview.
  - Read-only, scoped to `poster/*`, in the statement that already exists.
  - No new job, resource or deploy step.
- **Costs:**
  - One `HeadObject` per poster read on a preview.
- **Rationale:** It meets the operator's ask with the mechanism takes already prove.

### Option B — keep nulling the poster key (rejected)

- **Raised by:** author, in ADR-2026-08-09T1654
- **Summary:** Previews keep showing tickets without posters.
- **Strengths:** Nothing changes and the preview touches no production object.
- **Costs:** The poster ticket cannot be reviewed on a preview.
- **Rejection rationale:** Loses on the first criterion. The operator rejected it in chat on 2026-12-09.

### Option C — copy poster objects into each preview's bucket at deploy (rejected)

- **Raised by:** author
- **Summary:** A deploy step copies `poster/*` from production into the preview's bucket, and the key is cloned as is.
- **Strengths:** The preview reads only its own bucket at run time.
- **Costs:** A new copy job with its own role, storage per preview, and a deploy step that can fail.
- **Rejection rationale:** Loses on moving parts, and it still needs read access to production to copy.

## Scores

|   | Option A | Option B | Option C |
|---|---|---|---|
| Users see real posters | ✓ every new preview | ✗ never | ✓ every new preview |
| Reach into production | ✓ read-only on `poster/*` | ✓ none | ✓ read-only, from the copy job |
| Moving parts | ✓ none new | ✓ none | ✗ a copy job and its role |

## Implementation pointers

- Spec: docs/features/pragma/concert-ticket-poster-fills/spec/spec.md
- Plan: none, Tier 1
- Commit: stamped by /after-task-kaizen on merge
- Files: apps/pragma/cdk/lib/stack.ts (`PRODUCTION_READABLE_OBJECT_KEYS`, `columnsToNullify`), apps/pragma/api/src/uploads/uploads.core.ts (`canReadFromProductionBucket`)
- Related ADRs: ADR-2026-08-09T1654 (replaces its poster half of `columnsToNullify`), ADR-2026-10-29T1115 (builds on)
