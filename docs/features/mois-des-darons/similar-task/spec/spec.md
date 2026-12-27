# A proposal that looks like an existing task says so first

## Goal

A member of Mois des darons who proposes a task that already exists sees it before sending, and is offered not to propose it. On 2026-12-26 production held both « Donner son sang » and « Don de sang », proposed by two members. The operator asked for « un système de similitude qui dise si une tâche semble la même et qui propose de ne pas la faire ».

## Behaviours

1. `Proposer` on a title that looks like an existing task sends nothing. The sheet shows `Elle existe peut-être déjà`, the tasks it looks like, `Ne pas proposer` and `Proposer quand même`.
2. The tasks shown are at most 3, the closest first, whatever their status. Each row is the one of the task list, so it tells the points, the time left or why the task was discarded.
3. A tap on one of them closes the proposal and opens that task. The rows follow the list: a task deleted meanwhile leaves the question, and once none is left the fields come back as they were typed.
4. `Ne pas proposer` closes the sheet and sends nothing. It is greyed while a proposal is on its way.
5. `Proposer quand même` sends the proposal as it was typed, detail and limit included. A failure, being offline included, shows in the sheet, which stays open. Nothing is kept to be sent later. The answer to a proposal whose sheet was closed closes no other sheet.
6. A title that looks like no task is sent at once, as before.
7. Two titles look alike when more than half of their words are shared, or when every word of the new one is in the old one. Case, accents, word endings, small words such as « de » or « son », and verbs that say nothing alone, such as « aller » or « faire », do not count, unless the title holds nothing else. A word of 6 letters or more counts as the longer one it starts, once the endings are off, so « congélo » is « congélateur ». « Don du sang » finds « Donner son sang ». « Aller chez le coiffeur » does not find « Aller chez le dentiste ».
8. An assistant is told, in the description of `propose_task`, to read the tasks first and to ask the member before proposing one that means the same.

## Limits

- The words are compared, not the meaning. « Changer une ampoule » does not find « Remplacer les ampoules grillées ». Measured on the 54 titles of production on 2026-12-26.
- The check reads the list the screen already holds. It helps a member and refuses nothing, so the API accepts two tasks alike, and a proposal sent before the list has loaded is not compared.

## Screens

The answer replaces the fields in the same sheet, so nothing scrolls at 375 px wide. A title there takes two lines at most, and a tap on it shows it whole.

## Out of scope

- Merging or removing the two blood donation tasks already proposed.
- Comparing the details of the tasks.
