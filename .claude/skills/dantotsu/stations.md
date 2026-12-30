# The stations of a kaizen, and what each review refuses

A kaizen is an analysis. No product code is written before the page is read. [`.claude/workflows/kaizen.js`](../../workflows/kaizen.js) runs four stations, and a reviewer who did not write the piece stands after each one. One refused line sends the piece back. A piece refused three times stops the run, and the last review says why.

Every station refuses these.

- **A thing without its name.** « a script », « four pull requests », « a setting », « the table » are refused. Write `site/src/lib/use-visual-viewport-gap.ts`, the four numbers, `worktree.baseRef` in `.claude/settings.json`, « the 3S board, tab Stability ». Say the language or the library when a name does not.
- **A word the reader must decode.** Use the exact technical term, then what it does here. The operator knows Stryker, Zod and React Query. He does not know a nickname invented for the page, such as « the case of a runner ».
- **Code typed from memory.** Each snippet names its path, its lines and its commit, and is cut from `git show <commit>:<path>` with enough lines around it to say where it runs.
- **An assertion without its source.** A measure names its command, query or log. What nobody observed is written « hypothesis », with the observation that would settle it.
- **An open item without its plan.** « I could not check » is followed by what was searched, online documentation included, and by what will settle it.

## 1. Facts

- The timeline is what the user did, one gesture per line, up to the defect: which screen, which app he left, what he came back to. Two readers replay it the same way.
- It says who was touched, how many times, for how long, and what the defect cost them.
- The defect was seen or replayed. Its screenshot sits beside the expected one. A defect with no screen shows its log line or its trace in the same place.
- It holds no cause and no solution.

## 2. Causes

- Each link is an event or a state somebody observed. It makes the one above happen, alone or with its named neighbour.
- **The absence of a solution is never a cause.** « Nothing forced », « no test », « nobody removed it » are refused. Ask what was there, and did its work, to produce the event: how the API was designed, which value was shared, which order the work ran in.
- The mechanism is explained down to the platform or the library, from its documentation or its source, quoted.
- The root is a condition of work someone can change, tagged Man, Machine, Method or Material, with the belief behind it read in the commit, its session or its spec.
- Correcting the root alone, in a replay, makes the defect go.

## 3. Solutions

- **The correction and the eradication are two answers.** The correction repairs this occurrence. The eradication says why the next one, in another screen or another application, cannot be written. A reader can tell them apart from their first sentence.
- **Nothing is hidden.** A change that silences an alert, swallows an error or raises a limit is refused as a correction. The refused call still fails for someone: say for whom, and repair that.
- The library already installed is asked first. Code of ours names the function of the library it replaces and why that one fails.
- Three options at least, one read where it ships, each run on the defect. The impact of the chosen one is told: which runs, which screens and what cost change, in figures.
- Shared code says where it lives, who calls it today, and what makes the next author call it instead of writing his own. A deletion says what keeps the code from being written again.
- **What can still happen is empty, or is out of our hands.** A case our own code still lets through is a missing eradication, so it goes back.

## 4. Page

- Someone who knows neither the subject nor the repository tells back the gesture, the cause, the correction and the eradication, from the page alone.
- Each before and after shows its two pictures, at a phone's width.
- Every snippet opens with its path and links to it. Nothing overflows at 375 px.
- A decision asked of the operator names the problem it comes from, what he would see change, and the exact line that changes.
