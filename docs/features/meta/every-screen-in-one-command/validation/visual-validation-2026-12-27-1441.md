# Visual validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Continues: [`visual-validation-2026-12-27-1235.md`](./visual-validation-2026-12-27-1235.md)
- App: pragma, at http://localhost:5174/ for the live page. `pnpm screens` serves the build itself
- Run at: 2026-12-27T15:08:40Z
- Tooling: agent-browser 0.45.1, and `pnpm screens` at commit 80744e9ab
- Only the rows 13a, 13b and 15c, and the behaviours 7 and 12, were checked. The spec links no design.

## Test data

The data is the one of [the first report](./visual-validation-2026-12-27-0141.md#test-data). These lines are added.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Fields of behaviour 7 | Behaviour 7 of the spec | 20 small pages: 11 fields too narrow or too low, 9 that fit. Among them a hint in larger letters, in capitals, in spaced letters and with tabular figures |
| One page read by both commands | Behaviour 12 of the spec | One defect of each kind, with tabular figures |
| A sheet open on a live page | Behaviours 12 and 17 of the spec | "New bar" on Pragma's `/bars` |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 07a | Behaviour 7 | "A field is too narrow or too low for its text, on the six sizes" | Ran the walk on the 20 small pages | The 11 are named at six sizes, the 9 are not named. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1441/07-fields.txt` | PASS |
| 07b | Behaviour 7 | A field whose text shows whole is not named in the application | Ran the whole walk of Pragma | `no defect on 149 screens and sheets, 7038 measures`. The four fields that the right font named wrongly in the report before are no longer named. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1441/14-pragma-run.txt` | PASS |
| 12a | Behaviour 12 | "prints the same measures": what the command names, the live page names | Ran both on one page with a defect of each kind, compared line by line | 60 lines in each, none in one only. The same defects on Pragma's `/app` are named too, with and without frames. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1441/12-parity.txt` | PASS |
| 12b | Behaviour 12 | "prints the same measures": what the command accepts, the live page accepts | Opened the sheet "New bar" on Pragma's `/bars`, ran both | The live page names 10 to 15 controls behind the sheet as `partly hidden`. The command says `no defect`. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1441/12-live-sheet.txt` and `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1441/12-live-sheet.png` | FAIL |
| 13a | Behaviour 13 | "CI runs the command for each application a pull request changes, and a defect blocks it. Each run ends inside the five minutes" | Read `.github/workflows/ci.yml`, asked GitHub for the runs, checks and pull requests of the branch | The jobs exist, with four walks split. GitHub returned 0 runs, 0 checks and 0 pull requests | UNVERIFIABLE |
| 13b | Behaviour 13 | "A page that draws no frame is still measured" | Stopped the frames on a small page with and without a list, then on Pragma's `/bars` | 12 measures on each small page, and `no defect`. Pragma's `/bars` gives its 18 measures. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1441/13-no-frame.txt` | PASS |
| 15c | Behaviour 15 | The accent of "À venir" cut by the top of the window, put back, is named | Took the header's room off as in the last two runs, ran the command | `cut: text "À venir", 1 px past the top of the screen`, at 375x553 and 320x568 with each data. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1441/15-home-accent-named.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1441/15-home-accent.txt` | PASS |

## Notes

- **12b.** At 375x553 the live page prints this, and similar lines at the three other sizes that must fit.

  ```text
  375x553 the page does not scroll. "Band" is partly hidden, 8 to 52 px, "Outreach message" is partly hidden, 94 to 130 px, "Name" is partly hidden, 159 to 203 px, …
  ```

  - The sheet looks right on the picture. Behaviour 17 lets a dialog cover the page.
  - The lines come from `HIDDEN_CONTROLS` in `scripts/browser/screens.ts`, not from the measure the two commands share. It arrived from `main` with #617, in the merge 80744e9ab. It forgives only `dialog:modal`, and Pragma's sheet is a `section` with `role="dialog"`.
  - Two more names appear on live pages without a sheet, at 375x553. On `/app`, "Sun, Dec 27, 2026 · 16:02" is named because the row below it lies over the last 8 px of its 44 px tap area. Its text is whole. On `/catalog`, "Slow Burn" is named because it passes under "Add a song", and the page scrolls it out. The shared measure names neither. They are in `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1441/12-live.txt`.
  - The visual validator runs this script with each sheet open, so it would read these false names each time.
- **13a.** The workflow runs on pull requests and on `main`, and the branch has no pull request yet. Its jobs have `timeout-minutes: 10`, so nothing in the workflow stops a run at five minutes. Here, on four cores, Pragma's whole walk took 282 s without its build. CI splits it in three. This says nothing certain about a CI runner.

## Verdict: FAIL
