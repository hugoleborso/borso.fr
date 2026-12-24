# Friction log of claude/cool-mccarthy-ifi2a8

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-24 01:33] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; cat > docs/features/mois-des-darons/custom-boards/spec/spec.md <<'E' # A mem … sh -u origin claude/cool-mccarthy-ifi2a8 2>&1 | tail -3; git status -sb | head; git log --oneline -1)
- [2026-12-24 05:19] `main` isUiInScope reads a section named 'What the user sees / does', and the spec template has no section of that name; the start agent answered true anyway, twice (where: .claude/workflows/feature-pipeline.js:196)
- [2026-12-24 05:19] `main` eight slices were committed before the first coverage run; two unreachable branches refused the push and ended the run as needs-operator (where: feature-pipeline integrate-02, pre-push tests-mois-des-darons)
- [2026-12-24 07:28] `visual-validation-02` exits saying the target's centre stayed covered by the chart svg; the tile itself opens on a touch of 'main section svg' (where: scripts/phone.sh touch 'main section button[aria-label^="Agrandir"]')
- [2026-12-24 07:28] `visual-validation-02` innerWidth was 1280 in the touch output although phone.sh start had set 375; agent-browser set viewport put it back (where: scripts/phone.sh touch after a Playwright script on the same session)
- [2026-12-24 05:44] `technical-validation-01` the brief of this run held no base_ref and no round; both were derived from git merge-base and from the empty validation folder (where: .claude/agents/technical-validator.md, What you receive)
- [2026-12-24 05:44] `technical-validation-01` one run over the 71 gated files of the branch took about 17 minutes, and ended with 96 mutants alive (where: scripts/mutate-changed.sh d011c159dc7596bdd6089b76f130405c1621071c apps/mois-des-darons)
- [2026-12-24 07:31] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-24 07:53] `visual-fix` At 375x560 the settings of a component took 340 px and the drawing of its preview kept 18 px. The visual report had listed only the cut position name. (where: apps/mois-des-darons/site/src/components/organisms/ComponentPreview.tsx)
- [2026-12-24 07:53] `visual-fix` Every drawing test passed while tiles with a slider overlapped their texts at 375x560. The lowest size tested was 155x90 and the tiles measured there were 21.5 px high. (where: apps/mois-des-darons/site/src/components/atoms/chart-drawing.test-utils.ts)
- [2026-12-24 08:21] `visual-mois-des-darons-2026-12-24-0755` refused with 'the target's centre stayed covered by <svg role=img ...>', while a touch on that svg opens the component (where: scripts/phone.sh touch 'button[aria-label^="Agrandir"]')
- [2026-12-24 08:21] `visual-mois-des-darons-2026-12-24-0755` the touch ran at innerWidth 1280 and reported isRealTouch true with no problem (where: scripts/phone.sh touch in a session opened by agent-browser open)
- [2026-12-24 08:46] `low-cells` a low-tile:line-clamp-1 class lost to [@container(min-height:6rem)]:line-clamp-3 and the title kept two lines; no test saw it (where: apps/mois-des-darons/site/src/components/organisms/TileFace.tsx, viewport 1024x480)
- [2026-12-24 08:48] `hook:validation-runs-as-its-agent` a visual recheck in docs/features/mois-des-darons/custom-boards/validation does not name its test data (where: Agent)
- [2026-12-24 09:21] `visual-mois-des-darons-2026-12-24-0847` exits with 'the target's centre stayed covered by <rect …>', then on 'main section h2' with 'covered by <button aria-label=Agrandir …>'; the same tap on a number tile lands (where: scripts/phone.sh touch 'button[aria-label^="Agrandir"]' on a board of charts at 375 x 667)
- [2026-12-24 09:22] `visual-mois-des-darons-2026-12-24-0847` same exit, 'covered by <p …>', contrary to the end of the entry above; the tap landed with the number's own <p> as target (where: scripts/phone.sh touch 'button[aria-label="Agrandir Jours actifs"]' on a number tile)
- [2026-12-24 09:26] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
