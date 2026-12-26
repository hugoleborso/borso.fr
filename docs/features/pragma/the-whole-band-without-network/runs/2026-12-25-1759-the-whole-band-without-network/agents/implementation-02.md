---
status: done
summary: A new setlist order applies to a setlist that changed, an unchanged list answers 304 inside the read batch, and each kept write says how long it waited and how often it was sent.
artifacts:
  - apps/pragma/api/src/setlists/setlist-break.core.ts
  - apps/pragma/api/src/setlists/setlist-entry.service.ts
  - apps/pragma/api/src/app.ts
  - apps/pragma/api/src/read-batch/read-batch.service.ts
  - apps/pragma/api/src/idempotent-writes/idempotent-writes.middleware.ts
  - apps/pragma/domain/read-batch.core.ts
  - apps/pragma/domain/request-headers.core.ts
  - apps/pragma/site/src/lib/read-batch.core.ts
  - apps/pragma/site/src/lib/read-batch.adapter.ts
---

**Checked:** 2,031 core tests and 709 end-to-end tests pass on the files the change touches. Typecheck, oxlint and oxfmt are clean.

For the next slices:

- **`PUT /api/setlists/:id/reorder` answers the order it wrote**, breaks included, in `entryIds`. It answered the ids it was sent, which is false once an order is merged. The plan does not name this. No code of the site reads that field today.
- **An order that names no break of the setlist is read as songs only**, so the breaks keep their slots. That includes an order whose own breaks were all deleted meanwhile.
- **An order whose songs are all gone changes nothing and answers 200.** It answered 409. The assistant tool does the same.
- **For slice 3, sending the version:** put `if-none-match` in the headers of a typed-client read. The answer carries `etag`, and a 304 has `ok` false and no body. `BatchedAnswer.etag` is optional, so the new site still reads an API that is not deployed yet.
- **For slice 3, previews:** when the site and the API have two origins, the browser hides `etag` on a read sent alone, because the shared CORS settings of `infra/cdk` do not expose it (read in the code, not measured). Such a list is read whole. A read inside a batch is not concerned.
- **For slice 3, waits:** the headers are `PRAGMA_REQUEST_HEADERS.waitedMilliseconds` and `.tries`, whole numbers. Anything else is left out of the wide event. They are recorded only for a kept write with a valid key.
- **For slice 6:** the fake server of `site/src/lib/kept-setlist-writes.test.tsx` still answers `reorder-stale`, which the setlist route no longer does.
- **Hono's `etag()` skips writes by itself**, so it is mounted with no condition of ours (read in the installed version).
