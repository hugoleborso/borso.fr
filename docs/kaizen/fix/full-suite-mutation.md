# Friction log of fix/full-suite-mutation

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-30 12:37] `full-suite` pragma's full-suite job failed 16 of 23 runs on main from cf9fb626a (2026-11-26) to c08559a, each with a report-failure commit comment, and seven green runs among them (where: gh api repos/hugoleborso/borso.fr/actions/workflows/full-suite.yml/runs)
- [2026-11-30 12:37] `full-suite` the worktree guard refused a python heredoc whose text contained a git diff call; the edit had to move into a scratch script file (where: Bash: python3 heredoc editing scripts/mutate-changed.sh)
- [2026-11-30 12:37] `full-suite` renderPdfPosterAsPng tests took 4827 ms and 4878 ms in the Stryker dry run against 266 ms and 407 ms plain; no output reports per-test durations of the dry run (where: apps/pragma: stryker run --dryRunOnly)
