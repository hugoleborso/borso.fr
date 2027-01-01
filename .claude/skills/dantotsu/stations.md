# The checkpoints of a kaizen

[`.claude/workflows/kaizen.js`](../../workflows/kaizen.js) runs the stations. Each review grades every checkpoint of its station by its number, with the line of the piece that holds it or breaks it. A broken checkpoint is a question, never the answer, for the one who builds, who puts it right once on the way. What he still refuses to change goes on the page, for the operator to settle. A chain with a broken point is challenged again once corrected. Only a failing run sends a built piece back: the command its judge ran on that commit, with what it printed. A remark without one goes with the piece. A solution that two failing runs refuse is set aside, and the others go on.

[The tab bar of Pragma](../../../docs/dantotsus/the-tab-bar-moved-by-the-script-that-placed-it.md) is the piece the operator validated. Read it for its depth: each cause with its code, from the bar down to one false idea, then an eradication on that idea.

## Groups

- **G1** What the group shares is what its frictions look like, or the way of working they come from.
- **G2** Its title is the gap a person met, without the solution.
- **G3** No two groups would be answered by the same analysis.

## Causal chain, graded before anything else

This is what a challenge is for. The challenger answers « Pourquoi ? » between every two points, with the other cause that could have made the upper one happen, then asks it once more under the root. One more why always has an answer, so an answer alone breaks nothing. It breaks a checkpoint when it changes what must be repaired or what must become impossible to write, and the challenger writes that other solution in its question. Otherwise it is a note, and the chain stands. On a built piece, he plants the defect that cause predicts and shows the run. A broken checkpoint leaves the solution ungraded, because it would answer the wrong cause.

- **C1** The points cascade. « Parce que », said between every two points from the symptom down, is true: the lower one makes the upper one happen, alone or with the neighbour drawn beside it. A chain is causes, never what happened one day after another. « La PR 331 est fusionnée, parce que l'essai Chromium était vert » tells a story: the trial goes to C7. No other cause explains the upper one as well and asks for another solution.
- **C2** Each point is a state of the code, the machine or the author that was there and did its work, with its value. The absence of a solution is never one: « no test », « nothing forced », « nobody removed it ».
- **C3** Each point is concrete. A script, a table, a setting, a component carries its name, and a technical term its exact one. « un réglage » is refused, `worktree.baseRef` in `.claude/settings.json` passes. A name alone does not pass either: the sentence says what the named thing did, with its value before and after when it has one, and never by an image such as « rend sa hauteur » or « paie ».
- **C4** One line of defect, where obtained leaves expected, and a trigger anyone replays. The trigger is a gesture, shown above the chain, never one of its points.
- **C5** The chain is dug. Below the faulty line comes why it was written so, such as the belief, the instruction or the example its author copied, and the platform or the library is explained from its documentation or its source. The commit, its date and the trials are the proof of a point, never a point. It stops at the first condition whose removal keeps this defect and its similar cases from being written. It owes no account of every person who met the line, nor of what each one thought: « Un script place la barre d'après la hauteur du viewport » was deep enough for the operator.
- **C6** The root is the last point, at the very bottom of the chain, and « parce que » is true between it and the point above. It names the false idea, as thought and actually, on a Man, Machine, Method or Material condition. It is proven by a quoted source or a replay. Knowing it, the author writes the right code the first time. One author's idea is enough. A later copy or a past review that missed it is detection, in C7.
- **C7** Each layer that let the defect through has its own specific reason.

## Facts, corrected on the way

A wrong or missing fact is written with its correction, and whoever takes the piece next puts it right. A fact whose correction changes a point of the chain or the root is a broken C1 or C6, and the line says which point falls.

- **F1** The impact shows what the user saw beside what they should have seen, with the gestures that led there and the figures, each with who measured it. No solution in it.
- **F2** Each point shows its real code, by path, lines and commit, with the value obtained, the value expected and the tool that read them. What nobody observed is written « hypothèse », with what would settle it.

## Correction and eradication

- **S1** The correction changes the line of defect and removes the root found, not a neighbour of it.
- **S2** No better countermeasure was missed. The function of the library already installed was asked first, then what others ship, read where they ship it. Three options were run on the defect.
- **S3** Nothing is hidden. A silenced alert, a swallowed error or a raised limit is no correction: say for whom the call still fails, and repair that.
- **S4** The correction repairs this occurrence. The eradication says why the next one, on another screen or in another application, cannot be written, by treating the root, the last point of the chain. It is radical: with the false idea still in his head, the next author cannot write the defect anywhere, because the code, the choice or the calculation it needs is gone or refused. A solution that treats a point above it is a correction. Their first sentences tell them apart.
- **S5** The eradication is a mechanism, tried by planting the defect again, never a to-do list. Shared code says where it lives and what makes the next author call it. A deletion says what keeps the code from being written again.
- **S6** Similar cases were searched for and listed, with the command. A case our own code still lets through is a missing eradication.
- **S7** The success check is one command, with its figure today, the figure expected and the day to read it.

## Test, by someone who did not build

- **T1** The gestures were replayed on the version before and on the version after, with a picture of each at 375 px wide, or its log line when no screen shows it.
- **T2** The defect, written again in another file and in another application, is refused.
- **T3** The code is the solution that was accepted, and the root is gone from it.
- **T4** What worked still works: nothing else a user sees has moved. The author ran the tests of the changed files, and CI runs their mutation and the whole suites before the merge.
