# What the operator asked and corrected around PR #612

Restated in engineering words, with no quote, because the repository is public. One transcript read, the one of the session that shipped the pull request. Times are UTC, on 2026-12-27.

## The feature

- The bots play too fast to be read, and nothing separates two turns. Asked on 2026-12-24 in another session, whose fix left one path open: the offer of a bot nobody answers.
- 05:18: the go to merge, given in the chat after one closed question that named the rest of 1.5 s and 2.5 s and the deploy of Archipel.

## Corrections of the analysis of this defect

- 03:23: the eradication could not be understood, neither its wording nor its content.
- 03:28 and 03:35: an eradication that states an intention is refused. It has to show the code that makes the defect impossible.
- 03:35: the cause restated the faulty line. It has to go past it, to why the author wrote it, and show the code behind a toggle. The same holds for the correction.
- A test on the tables of the game has to stop elements from changing size on their own. Built, not shipped.

## Facts only that session holds

- The first fix, `806a33221`, passed its reviews with the path of the expired offer still open. A replay on `main` found it later.
- The cause was first written as the wording of the spec. The transcript of the coding session showed the brief had contradicted the plan. The guard on briefs changed in PR #601.
- Three technical reviews: two failed, on one common cause, the search of the last move written in several places. `findLastMove` replaced them, and the third passed.
- Auto mode refused the merge twice after the go. The operator allowed the exact command, and it ran.
- Production logs over the seven days before the merge: 64 of 125 wakes that played a bot applied several records at once, in two games. Production of Archipel has no read-only database role, so the figure comes from the wide events, which name neither the kind of a bot's move nor its exemption.
