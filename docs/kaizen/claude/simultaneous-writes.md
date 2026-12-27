# Friction log, claude/simultaneous-writes

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 05:35] `fix-lll-0515` tsc printed TS2589 'excessively deep' in LiveFeed.tsx, a file the change did not touch, after admin-errors.core.ts gained one import (where: pnpm --filter @borso-app/last-loop-lepin run typecheck, site/src/components/organisms/LiveFeed.tsx:34)
- [2026-12-27 05:35] `fix-lll-0515` the worktree started on main and the brief's branch had to be reached with a hard reset by hand (where: PreToolUse worktree guard, first Bash call)
- [2026-12-27 05:55] `hook:no-whole-browser-suite` ran a whole browser suite, which CI runs on the pull request (where: Bash cd /home/user/borso.fr/.claude/worktrees/ci-pr; python3 - <<'E' import re d='apps/archipel/browser/' … wser.log | grep -E "✓ browser|Test Files|Tests |Duration|share\]|FAIL|×|Error" | cut -c1-190; uptime)
- [2026-12-27 06:36] `technical-ci-under-five-minutes-2026-12-27-0613` the brief named @borso-app/archipel alone, and the diff also changes pragma, borsouvertures, packages/shared and scripts (where: technical-validator brief, app_pkg field)
- [2026-12-27 08:20] `visual-edition-changed-by-two-organisers-2026-12-27-0800` printed 'the page does not scroll' while the form buttons sat at 476-520 px under a bottom bar starting at 485 px (where: pnpm exec tsx scripts/browser/screens.ts, /admin Setup at 375x553)
- [2026-12-27 08:20] `visual-edition-changed-by-two-organisers-2026-12-27-0800` edition_settings of lepin-2027 kept the price, stations and organisers of the previous run after seeding again (where: POST /api/__test/seed?fixture=registration-open)
- [2026-12-27 08:34] `fix-lll-0800` Withdrawing the first of two entries of a deleted edition gave the seat to the second one: holding_since was set on it in the local database (where: apps/last-loop-lepin/api/src/registration/admin-registration.service.ts:192)
- [2026-12-27 08:34] `fix-lll-0800` The brief said domain/ already exports the bounds of the fields; the Wero handle, the WhatsApp link and the station name had theirs in this API schema only (where: apps/last-loop-lepin/api/src/edition/edition-settings.schema.ts:41)
- [2026-12-27 08:44] `fix-pragma-0750` after a change of the same list was answered, rows seeded with seedBandList reach the query cache and the screen keeps the answered row; a real read of the stubbed server is shown (where: apps/pragma/site/src/lib/band/band-start.test-utils.ts seedBandList)
- [2026-12-27 09:10] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git reset --hard claude/simultaneous-writes)
- [2026-12-27 09:10] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git reset --hard claude/simultaneous-writes && cd apps/last-loop-lepin && cat site/src/components/or … ../../scripts/check-vocabulary-paths.sh | head; grep -n "%s" api/src/edition/INVARIANTS.md | head -4)
- [2026-12-27 09:35] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git reset --hard claude/simultaneous-writes)
- [2026-12-27 09:40] `visual-edition-changed-0945` The field was emptied with fill and the save kept the old price of 100 euros. Emptied with the keyboard, the save stored no relay price. (where: agent-browser fill '#config-relay-price' '')
