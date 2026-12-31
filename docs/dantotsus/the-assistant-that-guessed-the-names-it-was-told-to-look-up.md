---
date: 2026-12-31
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#199'
fix-commits: [self]
eradication-kind: check
eradication-paths: [apps/talos/api/src/memory/memory-shape.core.ts, scripts/database/schema-shape.core.ts, scripts/database/db-read.ts, apps/talos/api/src/helpers/errors/error-response.core.ts]
time-to-detect: days
tags: [talos, dsql, agents, observability]
zone: apps/talos/api/src/memory
weak-point: prose-stands-in-for-a-check
recurs: none (the entries near this one are about a document that is false; here the document is true and is read too late)
---

# Talos: 32 calls of the assistant refused in 7 days instead of 0

## User impact

The operator's night assistant lost queries and batches. Sentry rang 19 times
from 12 November. #450 then silenced those refusals, and they went on unseen.

| Moment | Seen | Expected |
| --- | --- | --- |
| 30 December, 01:21:43 UTC | `SELECT slug,status,title FROM memory_draft` is refused, `column "title" does not exist` | The column is `subject`, and the drafts are read |
| 30 December, 01:26:00 | A whole batch is refused, because a commitment is sent back with the null date Talos had just served | The batch is written |
| 25 December, 01:24:51 | 10 queries refused in 3 seconds | 0 |
| 24 to 31 December | 32 calls refused, 25 queries and 7 batches | 0 |
| 1 to 31 December, the other apps | 28 of 376 calls of `scripts/db-read.sh` end on `does not exist` | 0 |

The counts come from CloudWatch, read on 31 December. No call was refused that
night. The texts of 25 December were not read, so their cause is inferred.

## Causal chain

- Talos answers 400, `column "title" does not exist`.
  - because the assistant wrote `title`, the column of `memory_proposal` it had
    queried in the same command, and not `subject`:

    ```sql
    SELECT slug,status,title FROM memory_draft WHERE status='pret'
    ```

    - because the instruction it had read 18 seconds earlier names the table
      without its columns, and tells it to run another query for them. This is
      the line of defect, line 45 of the skill `lire-memoire` of Talos:

      ```md
      `memory_focus_item`, `memory_proposal`, `memory_draft`, `memory_journal_entry` […]
      Les colonnes se lisent par `SELECT table_name, column_name FROM information_schema.columns …`
      ```

      - because its author believed that an assistant told where the columns are
        reads them before it writes its query.

`CLAUDE.md` of this repository carried the same idea for the six other
databases. It gave `APP=<app> scripts/db-read.sh "<one SELECT>"` and no table.

**Trigger.** The night needs a table no skill gives a query for. Here,
`APP=last-loop-lepin scripts/db-read.sh "SELECT interval_minutes FROM editions"`
replays it: the column is `interval_min`, and five calls of December guessed
otherwise.

## Root cause of occurrence

*Thought an assistant told where to read the columns reads them before its
query, actually it reads them for the tables it doubts, and guesses the others.*
(Material)

In production, the sessions of 27, 29 and 30 December read no column before
their first refusal (read in their transcripts). In 12 nights replayed on
31 December with the old text, all 12 read columns first. One was still refused:
it had listed six tables, then asked `memory_entity` for `type`. The column is
`kind`. In 12 nights with the names printed at the start, none was refused.
1 against 0 in 12 proves nothing alone. An earlier series of 128 nights gave 10
refused of 46 without the names and 2 of 82 with them. Its files are gone, so it
cannot be replayed.

## Detection failure causes

- **The session:** it corrects its query and ends. Its report does not name the
  refusal, and the next session starts from nothing.
- **Tests of `talos.py`:** their fake server accepts any name.
- **Sentry:** it rang. #450 read the refusals as answers given on purpose and
  stopped them for every caller.
- **The wide event:** it holds `memory-refused` without the refused name.
- **The reader Lambdas:** nobody counted their refusals.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| The names served by the API and printed at the start of the session | [Infrawise](https://dev.to/siddharth_pandey_27/stop-pasting-your-database-schema-into-every-ai-prompt-5bk0), which reads the schema at each start | 0 refused of 12 nights, 167 queries. 6 KB read per session. It covers fields, verbs and keys too |
| Harden the sentence, "read the columns first" | [LangChain](https://docs.langchain.com/oss/python/langchain/sql-agent), "Do NOT skip this step" | All 12 nights with the old text read first, and one was still refused on a table it had not listed |
| Named commands instead of SQL | [MCP Toolbox](https://github.com/googleapis/mcp-toolbox) | 3 refused of 16 nights in the earlier series. The guess moves to the tables with no command |
| Print the tables of the six apps at the start of every session here | ours | Refused: 308 to 4,232 characters an app, in sessions that mostly read no database |
| Refuse a query of `scripts/db-read.sh` until its tables were printed | ours | Kept for this repository. The guess never leaves the machine. One more Lambda call per query |
| Leave the refusals silent | #450 | 0 alert, 32 refused calls in 7 days |

## Countermeasure

`GET /api/agent/shape` prints the tables, operations, verbs and keys from the
code and the database that judge the calls. The 13 operations that refused a
null served by `/sql` accept it.

`memory-refused`, `memory-not-found` and `invalid-agent-token` ring in Sentry
again. A page or a document that does not exist does not. The assistant asks
whether it exists before it writes it, and its set is open, so the 404 is the
answer. The wide event keeps `memory-slug-absent`. A state key belongs to a list
the shape prints, so an unknown key is a wrong call and rings.

## Eradication

`scripts/db-read.sh` runs no query without the mark of the tables. The mark is
the hash of their names and columns, printed on the line above them. A query
with no mark, or with the mark of older tables, gets the tables and exits 3.
`/api/agent/shape` is generated, so it cannot drift from what the API accepts.

**Reference:** the commit adding this file.

```diff
-APP=<app> scripts/db-read.sh "<one SELECT>"
+APP=<app> scripts/db-read.sh            # prints the tables and their mark
+APP=<app> scripts/db-read.sh <mark> "<one SELECT>"
```

`rg -n "dsql-shell|/api/agent/sql|information_schema" CLAUDE.md .claude docs/knowledge scripts`
shows the two other SQL doors. `scripts/dsql-shell.sh` is the operator's own.
`/api/agent/sql` is the one of Talos, whose repository needs a pull request
(`docs/operator-backlog/talos-reads-the-memory-shape-at-start.md`).

| Way | Run | Result |
| --- | --- | --- |
| refuses a statement whose author read no table | `scripts/database/schema-shape.core.test.ts` | refused |
| refuses the mark of other tables | `scripts/database/schema-shape.core.test.ts` | refused |
| every column it serves is one a query may read | `apps/talos/api/src/agent/agent.controller.test.ts` | refused |
| accepts back the null read in | `apps/talos/api/src/memory/memory-changes.schema.test.ts` | refused |
| reports a call of the assistant refused as | `apps/talos/api/src/helpers/errors/error-response.core.test.ts` | refused |
| A brief hands a subagent a mark without the tables, and the subagent guesses | `scripts/db-read.sh`, which sees a valid mark | passes |
| A session of Talos starts without the shape, until its own pull request merges | `python3 -m unittest tests.test_formes` on the patched copy fails | passes |
