---
summary: 'Bash `read` and `mapfile` take a pipe or a process substitution one byte per system call, so a shell gate that loads a few hundred kB through them spends most of its CPU there; keep big streams in awk or a `$(...)`, and time a gate as user plus sys.'
triggers:
  commands:
    - '\btime\s+bash\s+scripts/'
    - 'TIMEFORMAT'
---

# Bash `read` takes a pipe one byte at a time

The vocabulary gate, then a shell script, merged with PR #478 at about 0.4 s of CPU,
against the 300 ms budget of one pre-commit check
(`docs/standards/14-tool-runtime-budgets.md`). Its last technical review had
marked that blocking. `strace -f -c` on the gate showed where it went
(measured, 2026-12-10, bash 5 and mawk 1.3.4):

| | `read` system calls | CPU, user plus sys |
| --- | --- | --- |
| The gate at the merge | 730,531 | 0.39 to 0.42 s |
| After the sweep of PR #478 | 86,046 | 0.22 to 0.26 s |

The gate printed 335 kB of records with awk, one per `Held by` line and
section, and loaded them with `mapfile -t records < <(awk ...)`. It then fed
them all again to a `while IFS=$'\t' read -r ...` loop. Bash cannot read ahead
on a pipe, because it must leave the rest for the next reader, so each builtin
reads one byte per call. On a regular file it can read a block and seek back
(inferred, not measured here).

What to do:

- Keep a big stream out of `read` and `mapfile`. Capture it with `$(...)`,
  which reads in blocks, and filter it with `grep` or awk before any bash loop
  sees it. The sweep loads only the 206 section records into bash
  and hands the 1,019 `Held by` records straight to awk.
- Count system calls before you count forks: `strace -f -c bash <gate>`.
- Time a gate as user plus sys. The budget counts "CPU time of the check and
  everything it starts", and a round of PR #478's review read `%U` alone, which
  left out 0.17 to 0.25 s of sys per run. `/usr/bin/time` is not installed
  here, so use `TIMEFORMAT='real %R user %U sys %S'; time bash <gate>`.

## Related

- [`gate-timings-before-and-after.md`](./gate-timings-before-and-after.md)
- [`../dantotsus/a-written-runtime-budget-nobody-enforced.md`](../dantotsus/a-written-runtime-budget-nobody-enforced.md)
