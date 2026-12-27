# Friction log of claude/lessons-from-pr-610

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 07:32] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; S=/tmp/claude-0/s/188188917544/scratchpad/plant; rm -rf $S; mkdir -p $S; cd  … );' > apps/web/site/src/tax.hook.test.tsx run "test of a .tsx hook weakened, no path" "" cd $S; done)
- [2026-12-27 07:38] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; mkdir -p apps/pragma/test/__snapshots__; git mv apps/pragma/site/src/__snaps …  git status -sb | head; pnpm exec tsx scripts/pr/check-feature-records.ts; scripts/kaizen.sh balance)
- [2026-12-27 07:48] `technical-validator` No test files found and exit 0, while apps/archipel/test/setup-worker-databases.ts and worker-database.setup.ts are in the diff (where: pnpm --filter @borso-app/archipel run test:e2e --changed 7607bedc34161ae113557a77d22cff1ac8e5d59e)
- [2026-12-27 19:16] `hook:merge-on-moved-base` tried to merge a pull request beside base commits no CI run tested with it (where: Bash cd /home/user/borso.fr; scripts/pr/merge-kaizen.sh 614; echo "exit $?")
- [2026-12-27 19:18] `hook:merge-on-red` tried to merge a pull request whose checks were not green (where: Bash gh api -X PUT repos/hugoleborso/borso.fr/pulls/614/merge -f merge_method=squash -f sha="$(git -C /home/user/borso.fr rev-parse HEAD)")
- [2026-12-27 22:06] `hook:agent-after-route` apps/pragma/test/phone-utils.ts changed before /route ran (where: Bash cd /home/user/borso.fr; S=/tmp/claude-0/s/188188917544/scratchpad; sed -n 690,745p apps/pragma/test/ … ragma/test/phone-utils.ts; plant; cp $S/pu.fixed apps/pragma/test/phone-utils.ts; git status --short)
