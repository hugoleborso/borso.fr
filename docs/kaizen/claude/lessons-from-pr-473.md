# Friction log of claude/lessons-from-pr-473

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-09 11:44] `operator-reader` 28 sequential pages to cover a 4.5 h session; 26 spilled to files of 66k to 615k characters, each holding 26 to 43 user events of which 3 were typed by the operator (where: mcp__claude-code-remote__list_events kinds=[user] limit=100 on session_01K69KnBY7yNpSTxq4if4mab)
- [2026-12-09 11:50] `kaizen-fixer` switching ActionSheet to a native dialog made every test that opens it throw 'dialog?.showModal is not a function'; jsdom 30.1.3 has no showModal, and talos, pragma and borsouvertures each stub it per test file (grep -rln 'showModal = function' apps) (where: apps/talos/site/src/components/organisms/CommitmentBoard.test.tsx)
- [2026-12-09 11:50] `kaizen-fixer` the whole talos site core suite ran past the 120 s foreground limit and had to move to the background (where: pnpm exec vitest run --project core site/src (apps/talos))
- [2026-12-09 12:07] `kaizen-fixer` after the move to a native dialog, showModal put focus on the scrim button: React's autoFocus prop leaves no autofocus attribute in the DOM, so the dialog's focusing steps never see it (where: apps/talos/site/src/components/organisms/ActionSheet.tsx autoFocus)
- [2026-12-09 12:07] `kaizen-fixer` the action sheet store kept the last test's sheet open into the next test; once it rendered as a dialog, container.querySelector('dialog[open]') matched it in place of the week day sheet (where: apps/talos/site/src/App.test.tsx week sheet test)
