# Visual validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Continues: [`visual-validation-2026-12-27-1622.md`](./visual-validation-2026-12-27-1622.md)
- App: pragma, at http://localhost:5174/ for the live page. `pnpm screens` serves the build itself
- Run at: 2026-12-27T17:47:57Z
- Tooling: agent-browser 0.45.1, and `pnpm screens` at commit 91418ce32
- Only the rows 12b, 13a, D1, D2 and D3 were checked. The spec links no design.

## Test data

The data is the one of [the first report](./visual-validation-2026-12-27-0141.md#test-data) and of [the last one](./visual-validation-2026-12-27-1622.md#test-data). No line is added. The concert was given a capacity of 100000, 1000 friends for each of the four members and a venue of 52 characters through the application's API. For D2 its capacity was first set to 120.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 12b | Behaviour 12 | "prints the same measures": what the command accepts, the live page accepts | Ran the live command on `/login`, `/app`, `/catalog`, `/bars`, `/sessions`, the concert form and three open sheets, then on `/app` with defects put on it | It names nothing on the nine screens and sheets, the date of `/app` and the password field of `/login` included. It names the defects put on `/app` at the six sizes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/12-live.txt`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/12-live-long-venue.txt` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/12-app-375x553.png` | PASS |
| 13a | Behaviour 13 | "CI runs the command for each application a pull request changes, and a defect blocks it. Each run ends inside the five minutes" | Read `.github/workflows/ci.yml`, asked GitHub for the pull requests and runs of the branch, ran Pragma's three parts here | GitHub returned 0 pull requests and 0 runs. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/13-shard-1.txt`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/13-shard-2.txt` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/13-shard-3.txt` | UNVERIFIABLE |
| D1 | Seen | The capacity field of the concert form shows whole the largest capacity it accepts | Saved a capacity of 100000, opened the form on the six sizes, ran the command on the form | The field reads 100000 at 320x568, 375x553 and 1280x720, and `scrollWidth` equals `clientWidth` on the six sizes. The command, whose concert now holds 100000, prints `no defect on 1 screen, 54 measures`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/D1-form-320x568-3x.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/D1-form.txt` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/D1-edition.txt` | PASS |
| D2 | Seen | The capacity field of the concert form is bounded | On a concert of capacity 120, typed 1000000 key by key at 375x553, pressed "Save" | The field stops at 100000. The server then holds 100000, and no alert shows. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/D2-typed.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/D2-saved.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/D2-save.txt` | PASS |
| D3 | Seen | The entry of a number cut by its arrows gives a measure that explains it | Put the narrow fields back in the code, ran the command on the form, restored the code | `"100000" and its arrows take 73 px in 62 px` and `"1000" and its arrows take 53 px in 42 px`, each at the six sizes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1727/D3-put-back.txt` | PASS |

## Notes

- **13a.** The branch has no pull request, and the workflow runs on pull requests and on `main`, so nothing ran in CI yet.
  - Its `screens` jobs have `timeout-minutes: 10`, so nothing in the workflow stops a run at five minutes.
  - Here, Pragma's three parts found no defect. The first took 225 s and the second 180 s, build included. The third walked for 102 s, after a wait for another agent's walk. The machine was shared, so these times do not prove those of a CI runner, which also installs the packages and Chromium.
  - The first pull request run of the branch settles this row.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
