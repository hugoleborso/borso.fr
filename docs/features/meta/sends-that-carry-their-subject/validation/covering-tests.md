# Tests that cover each behaviour

| Behaviour | Test file | Test title |
|---|---|---|
| 1. An earlier refusal stays out of the question | `apps/mois-des-darons/site/src/routes/TasksPage.test.tsx` | leaves the failure of an earlier proposal out of the question |
| 2. The refusal of the proposal asked about shows | `apps/mois-des-darons/site/src/routes/TasksPage.test.tsx` | says in the sheet that the insisted proposal did not go through |
| 3. The refusal of a closed question stays out of the next | `apps/mois-des-darons/site/src/routes/TasksPage.test.tsx` | leaves the refusal of a closed question out of the next one, even for the same title |
| 4. Each card waits for its own decision | `apps/talos/site/src/components/organisms/ProposalBoard.test.tsx` | holds each card until its own decision is answered, whatever was decided after it |
| 5. Each learning sheet waits for its own decision | `apps/talos/site/src/components/organisms/LearningList.test.tsx` | holds the sheet of the learning being decided, and leaves the sheet of another one free |
| 6. A second tile is punched during the first punch | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx` | punches a second runner tapped while the first is being punched |
| 7. A second bib is punched during the first punch | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx` | punches a second bib typed on the keypad while the first is being punched |
| 8. A runner is held until his own answer | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx` | holds the first runner until his own answer, even once the second is answered |
| 9. A passage holds the tile at its station alone | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx` | holds a runner whose passage is being recorded at that station alone |
| 10. The other punches can be cancelled | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx` | leaves the other punches of a runner free while one is being cancelled |
| 11. The other runners stay free during a withdrawal | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx` | holds the buttons of the runner being $act alone |
| 12. The other entries stay free, and a refusal names its runner | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx` | holds the registration being marked alone, and names it when it is refused |
| 13. A password stays under its own member | `apps/mois-des-darons/site/src/routes/MePage.test.tsx` | never shows the password given to one member under the name of another |
| 14. An edited title drops the refusal | `apps/mois-des-darons/site/src/routes/TasksPage.test.tsx` | leaves the failure of a proposal off the form once another title is typed |
| 15. A new search drops the results before | `apps/talos/site/src/components/organisms/BrainSearch.test.tsx` | takes the results of the text before off the screen while the next ones are read |
