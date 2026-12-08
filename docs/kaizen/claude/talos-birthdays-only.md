# Friction log of claude/talos-birthdays-only

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-08 18:32] `technical-validator` oxlint printed nothing at all on a clean run, not even a summary line, exit 0 (where: pnpm exec oxlint --type-aware <27 files>)
- [2026-12-08 18:38] `visual-validator` no long-press verb; wrote a CDP touch-hold script in the scratchpad to open the Relations tile action sheet (where: scripts/phone.sh)
- [2026-12-08 18:38] `visual-validator` top-level await rejected with 'not supported with the cjs output format' until renamed .mts (where: pnpm exec tsx <scratchpad>/hold.ts)
- [2026-12-08 18:38] `visual-validator` send() resolves to the CDP result's value, not the {result:{value}} shape; first read returned undefined (where: scripts/browser/cdp-session.ts createSender)
- [2026-12-08 18:38] `visual-validator` psql variable interpolation is not applied to -c, syntax error at ':' (where: psql -v v=... -c "... :'v' ...")
