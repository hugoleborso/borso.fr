---
status: open
found-in: 'claude/pensive-gates-gch1fz'
right: 'write access to the talos repository'
---

# Read the export of talos page by page in talos.py

`talos.py export` calls `GET /api/agent/export`, which answers the whole memory
in one body. The memory no longer fits in one Lambda answer, so the call fails.
Since this change it is refused with a 400 that names the route to use.

1. In `talos.py`, call `GET /api/agent/export/page`.
2. While the answer's `next` is not null, call it again with `?after=<next>`, URL-encoded.
3. Append the rows of each table of each page to that table.
4. Add the route to `apps/talos/MEMORY-CONTRACT.md`, which is frozen and needs the operator's agreement.

## Done when

- `talos.py export` writes a file that holds the rows of every page.
