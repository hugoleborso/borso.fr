# Friction log of worktree-wf_dbb49210-329-8

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 13:14] `implementation-06` form.reset(values) on a Deezer pick left the form untouched, so the next render of the page put the loaded song back over the pick (where: apps/pragma/site/src/components/organisms/SongEditForm.tsx:113)
- [2026-12-26 13:17] `implementation-06` a list row that lifts after a 200 ms press did not move, because drag moves at once and takes no hold (where: scripts/phone.sh drag '[aria-label="Déplacer Ma direction"]' '[aria-label="Déplacer Tout donner"]')
