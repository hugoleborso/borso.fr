# The weekly export is written again, and talos answers faster

## Who it is for

The operator, whose talos memory is exported to a bucket every Sunday, and the agents that call talos all day. Today the export fails without a word, and the quality board shows talos over its ceilings for 5xx, Sentry errors and p95 latency (`docs/quality/targets.md`).

## Evidence

Measured on 2026-12-22, in CloudWatch, the Lambda logs and Sentry.

- Every Sunday at 02:00 UTC the export job calls `GET /api/agent/export`. On 2026-12-20 Lambda refused the answer with `Http response code: 413 … Exceeded maximum allowed payload size (6291556 bytes)`, three attempts of 17 to 20 s, at 497 to 500 MB used of 512. The gateway counts three 5xx a week in each week since the one that starts on 2026-11-16.
- Sentry `BORSOFR-18`, one event on 2026-12-21: `POST /api/agent/changes` answered 500 on `duplicate key value violates unique constraint "memory_change_batch_pkey"`.
- Gateway p95 over 7 days is 2064 ms against a ceiling of 2000. 242 of 2415 invocations were cold. Init averages 710 ms, a cold first request 1002 ms, a warm request 139 ms. The slowest averages are `/api/agent/context` 921 ms, `/oauth/token` 846 ms, `/api/topics` 502 ms, `/api/agent/status` 454 ms, `/api/todos` 417 ms and `/api/agent/search` 342 ms.

## Behaviours

1. The weekly job writes a complete export whatever the size of the memory. No single Lambda answer carries the whole export, so growth cannot bring the 413 back.
2. A restore from what the job writes gives back every row the export covers, and each other caller of the export keeps working or moves with it.
3. An export run that fails reaches Sentry, with the reason.
4. Two `POST /api/agent/changes` that carry one idempotency key and run at the same time apply the batch once. The later one answers as a replay does, never 500. When the first is still running after about 5 s, the later one answers 429 and asks for the same call again, as `MEMORY-CONTRACT.md` says.
5. A cold first request and `/api/agent/context` wait on fewer sequential steps than before. The proof is a count of sequential waits or a local measurement, stated beside the change. A gain in production is labelled inferred until the deploy measures it.

## Out of scope

- More memory, more concurrency, a warmer. The operator decides those.
- Ideas that `docs/features/pragma/lambda-cold-start/findings.md` measured and refuted.
