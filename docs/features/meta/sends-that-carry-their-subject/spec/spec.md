# A screen shows the failure and the wait of the send it is about

## Goal

A form or a row never shows the failure or the wait of a send that was about something else. On 2026-12-27 the review of the similar-task question of Mois des darons found « Ça n'a pas marché. Réessaie. » above a proposal nobody had sent. The alert belonged to the proposal before it. The same defect came back under other shapes in Talos and Last Loop Lepin, and each was repaired by hand on its own line.

It serves the volunteer who punches two runners arriving together, the organiser who corrects a race, and the operator who sorts his learnings one after the other. The next maintainer inherits one way to read a send, taken from the library.

## Evidence

- `useMutation` keeps the state of its last send and nothing of the ones before. Read in `mutationObserver.ts` of `@tanstack/query-core` 5.108.7.
- Two readers were compared on the real library, with two sends in flight. The reader over the last send says that the first one is over while it still runs, and loses its refusal. `useMutationState`, the library's own hook, was right on every case.
- One case needs care with the library's hook. It remembers a send after its form has closed. A question that compares the title would show the refusal of the form opened before, so the question compares the proposal itself.

## Behaviours

1. Mois des darons. A proposal is refused, then another title looks like an existing task. The question `Elle existe peut-être déjà` opens with no alert.
2. Mois des darons. `Proposer quand même` is refused in the question. The alert shows there, because that proposal is the one refused.
3. Mois des darons. A refused question is closed, and the same title is proposed again. The question opens with no alert.
4. Talos, the proposals. While one card is being decided, the others stay free. A second card decided meanwhile does not free the first one, which stays held until its own answer. The page of one proposal, left and opened again during its decision, holds its buttons too, and the history holds only the rows whose decision is being recorded or taken back.
5. Talos, the learnings. While one learning is being decided, the sheet of another one opens with its buttons free. The sheet of the one being decided is held.
6. Last Loop Lepin, the punch grid. While a runner is being punched, the tile of another runner can be tapped, and both punches are sent.
7. Last Loop Lepin, the punch keypad. While a runner is being punched, the bib of another runner can be punched.
8. Last Loop Lepin, the punch grid. The runner being punched stays held until his own answer, even once another runner was punched after him.
9. Last Loop Lepin, the punch grid. The passage of a runner being recorded at one station holds his tile at that station alone.
10. Last Loop Lepin, the corrections. While one punch is being cancelled, the other punches of the runner can be cancelled. A refused one comes back to the list on its own answer, while the others are still being cancelled.
11. Last Loop Lepin, the withdrawals. While one runner is being recorded out or reinstated, the buttons of the other runners stay free, and his own are held.
12. Last Loop Lepin, the registrations. While one entry is being marked paid, refunded or withdrawn, the buttons of the others stay free, and its own are held. A refusal opens on the name of its runner, as `Alice Martin · No connection. Try again.`
13. Mois des darons, the team. A password given to one member never shows under the name of another.
14. Mois des darons. A proposal is refused, then its title is edited in the form. The alert leaves.
15. Talos, the memory search. While the results of a new text are read, those of the text before are off the screen.
16. Last Loop Lepin, the stars of the live page, of the relay list, of the follow sheet and of a runner's page. While one runner is being followed, the stars of the others stay free, and his own is held until his own answer.
17. Last Loop Lepin, the stars. Two runners followed one after the other are both followed, whichever answer arrives first. A list that was being read meanwhile takes neither off.
18. Last Loop Lepin, the stars. A follow that failed names its runner, even when another one left after it. Two that failed name both runners, as far as 40 characters go. Past that, as many as fit are named and the others are counted. A name leaves when the follow of that runner is sent again.
19. Last Loop Lepin, the punches, the withdrawals, the reinstatements, the corrections and the cancellations. A refusal opens on the name of its runner, as `Hugues Rambert · No connection. Try again.` It holds on the grid, on the keypad, at a station, and on the live page once the dialog of a punch is closed.
20. Last Loop Lepin, the admin screens. Two sends refused name both runners, even when the first was refused before the second left. A name leaves when the same write of the same row is sent again, or when another tab opens. A refused refund stays while a new password of the same runner is saved, and an entry without an account keeps its refusal while another one is written. They keep the reason they share. With two reasons, the alert says `Something went wrong. Try again.`
21. Last Loop Lepin. A button held while its send is recorded is faded, wherever the styles of the buttons are used.
22. Last Loop Lepin, a runner's page. A refused follow is said beside his star, without his name, which the header already shows. The list of his loop times keeps its height.
23. Talos, the page of a proposal to decide or of a draft. The message of the last gesture stands just above the buttons at the foot of the page, or above the tab bar while these are further down. It covers no button, tab or link, with or without a network. On a phone held sideways, a scroll frees what it covers.

## Success

| What people do | Query | Baseline | Threshold | Checked |
| --- | --- | --- | --- | --- |
| None in production. The defects reviewed were stopped before it | None. The figure is the review findings that name a send read without its subject | 4 of 120 findings (rows 69, 70, 92 and 118, December 2026, one reader) | 0 | At the next reading of the findings |

## Out of scope

- The hooks that read the wrong checkout. Their cause is another one, written in `docs/dantotsus/the-case-stopped-showing-and-its-cause-stayed.md`.
- The evaluation bar of Borsouvertures, which keeps the reading of the position before until the new one lands. `apps/borsouvertures/DESIGN.md` says so, under a section dated by the operator.
- The forms that write one thing and are held while it is written.

## Decided while building

- `useMutationState` is called where a mutation is declared, and its hook answers for one subject or for the set of subjects being written. No helper of ours was added.
- The question of Mois des darons compares the proposal object that was sent, never its title.
- The answer to a follow changes its own runner in the list on screen. The rest of the list it carries is ignored once a list is known.
- A follow refused after its page was left is not said on the page opened again. His star is empty there, which shows it. Behaviour 3 treats a refused proposal the same way.
- Each answer to a follow is followed by a new reading of the list, so a runner followed from another tab appears.
- A decision of Talos being recorded holds its row in the history too, so a row never offers to take back what is not recorded yet. The order at the server does not depend on it, because both writes share one scope and leave one after the other.
- In Last Loop Lepin a mutation that serves several rows returns a `RowSend`, which has no `isPending` and no `error`. `useCorrectPunch` does not, because `PunchTimeField` has one mutation for its one punch.
- `isAttemptOf` of the entrance form stays. It says when two passwords and emails are the same attempt, which is a rule of that form, and it was already right.
- The name before a refused registration was added because the rows are free now. Without it, a refusal reads as the row tapped last.
- Every send about one runner among several leaves through `sendAbout`, which asks for the name of its subject and is the one place that writes a refusal. The function that wrote the refusals of the punches, the one of the registrations and the component of the follows are gone.
- Three sentences lost the name they carried, because it now opens every refusal. `Alice already punched this loop.` reads `Alice · Already punched this loop.`
- Three follows that fail name as many runners as fit in 40 characters, and count the rest, as `Hugues Rambert, Zoé Lefèvre +1`.
- A new password refused for a registration names its runner once its sheet is closed. Inside the sheet, which shows the name, the reason stands alone.
- A new password refused after another refusal of the registrations joins it, from the sheet of a runner and from the view that asks for an address, whose refusal opens on that address. Behaviour 20 says which reason both names get. Opening a sheet clears nothing on the page, and a sheet shows its own refusal alone. A refused cancellation of a punch opens on the name of its runner, as every other refusal does. On the page where a runner records his own punch, a lost connection keeps the sentence that says so.
- Found with the network of a browser cut: without a connection a punch is refused at once, so the tap on the next runner wiped the refusal of the first. A refusal that asks to try again now stays until its own write is sent again, `Punch interrupted. Try again.` included. A final one, such as `Already punched this loop.`, still leaves at the next send, even when it shares the alert with a lost one.
- The alert holds one refusal per write, each with its own reason, and computes its names and its shared reason from them. A list of names could not say which write to take off: one runner has several writes, two entries without an account share one name, and one password is refused under an address in one view and under a runner in the other. The confirmation, the withdrawal and the catch-up of one runner count as one write, as do the payment, the refund and the withdrawal of one entry. Correcting an address takes off the refusal of the former address alone.
- A punch being cancelled is off the list because its send is in flight, and no longer because the list was changed ahead of the answer. Nothing has to be put back on a refusal, so one refusal waits for no other. The list is not read again once the cancellation is recorded, as before. No mutation of Last Loop Lepin writes ahead of its answer any more, and its query client dropped `keepLaterChanges`.
- A refused registration joins the walk of `pnpm screens`. With the longest names no row showed whole under the refusal, with or without the name before it. A long email takes the condensed type, and the counts line leaves while a refusal carries a long name.
- The memory search shows its spinner at each new text. It loses the steady list `keepPreviousData` gave it.
- A cancelled decision of Talos holds the learning it is about. It leaves the proposal card free, as before.
