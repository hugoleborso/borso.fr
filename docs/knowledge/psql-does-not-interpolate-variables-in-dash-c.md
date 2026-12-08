---
summary: '`psql -v name=value -c "... :''name'' ..."` fails with a syntax error at the colon, because psql interpolates variables only in input it reads, never in `-c`. Pipe the statement through stdin instead.'
triggers:
  commands:
    - 'psql\b.*\s-v\s.*\s-c\s'
  output:
    - 'syntax error at or near ":"'
---

# psql does not interpolate variables in `-c`

Measured by the visual validator of PR #470 on 2026-12-08, against the local
talos database of `scripts/dev-server.sh`.

`psql -v value=... -c "update ... set x = :'value'"` sends the colon to the
server as written, and Postgres answers `syntax error at or near ":"`. psql
substitutes `:name`, `:'name'` and `:"name"` only in the text it reads from
stdin or from `-f`. The `-c` string skips that step.

Feed the statement on stdin to keep the quoting psql does for you:

```bash
printf '%s\n' "update memory_state set value = :'value' where key = 'anniversaires';" |
  psql "$DATABASE_URL" -v value="$json"
```
