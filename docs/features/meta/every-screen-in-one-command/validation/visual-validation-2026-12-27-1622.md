# Visual validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Continues: [`visual-validation-2026-12-27-1441.md`](./visual-validation-2026-12-27-1441.md)
- App: pragma, at http://localhost:5174/ for the live page. `pnpm screens` serves the build itself
- Run at: 2026-12-27T16:47:12Z
- Tooling: agent-browser 0.45.1, and `pnpm screens` at commit 7abdd8725
- Only the rows 12b and 13a, the behaviour 7 and the concert form of Pragma were checked. The spec links no design.

## Test data

The data is the one of [the first report](./visual-validation-2026-12-27-0141.md#test-data) and of [the last one](./visual-validation-2026-12-27-1441.md#test-data). These lines are added.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Friends per member | `export const FRIENDS_PER_MEMBER_MAX = 1_000;` in `apps/pragma/domain/input-limits.core.ts` | 1000 for each of the four members, saved through the application's API |
| Capacity of a concert | `export const CONCERT_CAPACITY_MAX = 100_000;` at `apps/pragma/domain/input-limits.core.ts:31` | 100000, saved through the API, then 1000000 typed in the form |
| Fields of behaviour 7 | Behaviour 7 of the spec | The 20 small pages of the last report, and 8 more on the arrows of a number, the cross of a search and the arrow of a choice |
| Sheets open on a live page | Behaviours 12 and 17 of the spec | "New bar", the new concert with a capacity of 100000, "Visitor QR code" |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 07a | Behaviour 7 | "A field is too narrow or too low for its text, on the six sizes" | Ran the walk on the 28 small pages | The 14 bad fields are named at six sizes, the 14 good ones are not named. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1622/07-fields.txt` | PASS |
| 07b | Behaviour 7 | A field whose text shows whole is not named in the application | Ran the whole walk of Pragma | `no defect on 149 screens and sheets, 7038 measures`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1622/07-pragma-run.txt` | PASS |
| 07c | Behaviour 7 | The friends field that cut 1000, put back, is named | Gave the field its old width, ran the command on the concert form | Named at the six sizes, for the usual and the longest data. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1622/07-put-back.txt` | PASS |
| 07d | Behaviour 7 | The concert form shows 1000 friends whole | Saved 1000 for each member, opened the form on the six sizes | The four fields show 1000 whole, and the live command names none of them. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1622/07-form-375x553-3x.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1622/07-form-1280x720-3x.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1622/07-concert-form.txt` | PASS |
| 12b | Behaviour 12 | "prints the same measures": what the command accepts, the live page accepts | Ran the live command on four pages and on three open sheets | The sheets and `/catalog` are clean now. On `/app` at 375x553 the live page still names "Sun, Dec 27, 2026 · 17:23" as `partly hidden`, and the shared measure names nothing there. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1622/12-live.txt` and `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1622/12-app-375x553.png` | FAIL |
| 13a | Behaviour 13 | "CI runs the command for each application a pull request changes, and a defect blocks it. Each run ends inside the five minutes" | Read `.github/workflows/ci.yml`, asked GitHub for the pull requests, runs and checks of the branch | The jobs exist. GitHub returned 0 pull requests, 0 runs and 0 checks | UNVERIFIABLE |
| D1 | Seen | The capacity field of the concert form cuts the largest capacity it accepts at 320x568 | Saved a capacity of 100000, opened the form | The field reads "10000". `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1622/07-form-320x568-3x.png` and `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1622/07-concert-form.txt` | FAIL |
| D2 | Seen | The capacity field of the concert form has no bound | Typed 1000000, pressed "Save" at 375x553 | The form takes it, cuts its last digit, and the server refuses the change. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1622/07-capacity-over-limit.png` | FAIL |
| D3 | Seen | The entry of a number cut by its arrows gives a measure that says it fits | Read the entries of 07c and D1 | `"1000" takes 38 px in 42 px`, `"100000" takes 59 px in 62 px`. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1622/07-put-back.txt` and `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1622/07-capacity.txt` | FAIL |

## Notes

- **12b.** At 375x553 on `/app`, the live page prints this.

  ```text
  375x553 the page does not scroll. "Sun, Dec 27, 2026 · 17:23" is partly hidden, 101 to 145 px
  ```

  - The row "Répète du jour" starts at 137 px and lies over the last 8 px of the link's 44 px tap area. The text of the link is whole on the picture.
  - The line comes from `HIDDEN_CONTROLS` in `scripts/screens/hidden-controls-script.ts`. The shared measure ran on the same page in the same call and printed nothing.
  - The last report already gave this name. The other false names it gave are gone.
- **13a.** The branch has no pull request, and the workflow runs on pull requests and on `main`. Its jobs have `timeout-minutes: 10`, so nothing in it stops a run at five minutes. Pragma's whole walk took 340 s here, on four cores that another agent shared. CI splits it in three.
- **D1.** At 320x568 the field is 88 px wide, and its text needs 73 px where 62 px are free. The five other sizes show 100000 whole.
  - The walk of Pragma misses it, because its concert has a capacity of 120. With 100000 in `apps/pragma/test/screens/band.fixture.ts`, the command names the field at 320x568. The edit was reverted. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1622/07-capacity.txt` holds that run.
- **D2.** The friends fields clamp to their limit, and the capacity field of the new concert sheet has `max={CONCERT_CAPACITY_MAX}`. The one of `ConcertEditForm.tsx` has neither, and its schema accepts any digits. "Save" stays enabled, and a banner says "The server refused a change."
- **D3.** The field is cut, so naming it is right. The two numbers leave out the arrows the browser draws, so a reader sees a text narrower than its room and may take the entry for a mistake. Behaviour 2 asks each entry for its measure.

## Verdict: FAIL
