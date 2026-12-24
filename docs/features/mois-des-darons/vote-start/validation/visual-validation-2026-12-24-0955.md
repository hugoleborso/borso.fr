# Visual validation — A vote closes 24 hours after its first points

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Continues: [`visual-validation-2026-12-24-0942.md`](./visual-validation-2026-12-24-0942.md)
- Dev URL: http://localhost:5182/
- Run at: 2026-12-24T09:59:34Z
- Tooling: agent-browser 0.45.0

## Test data

The data is in the *Test data* section of [the first report](./visual-validation-2026-12-24-0942.md). This recheck adds no line. It used the titles, the vote values 0, 42 and 100, and lists of 0, 1, 4, 7, 15, 18 and 23 tasks. The long details were not used, because the row on the detail's scroll was not asked for.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen | The title of a task without a time keeps clear of the right edge | Measured the end of the text of 12 titles without a time, at 320, 360, 375, 390, 412 and 1280 px wide, as `Barbecue` and `Grand Daron` | The closest title ends 21 px from the edge at 375 px (`Faire réviser la voiture avant les vacances`) and 25.2 px in the column at 1280, for 20 px on the left. `Ranger la cave et porter le tri à la déchetterie`, at 0.1 px before, now ends at 96.1 px. Titles with a time stay 88 px or more away and never touch it. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/D1-au-vote-member-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/D1-au-vote-member-320x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/D1-au-vote-member-1280x720.png` | PASS |
| 08 | Behaviour 8 | Under `Au vote`, a task whose vote has started shows the time left, as before. | List and detail of `Résilier un abonnement oublié`, admin and member, 375 x 667 and 1280 x 720 | `17 h` in the list, a clock and `17 h` in the detail. `6 h` for `Préparer ses repas du midi`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/15-end-of-list-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/08-detail-timed-admin-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/08-detail-timed-member-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/08-detail-timed-admin-1280x720.png` | PASS |
| 09 | Behaviour 8 | One that has not started shows no time, in the list and in its detail | Same screens, `Faire vérifier sa vue`, and a title of 80 characters | The row holds the title and the limit. The detail holds the title, the limit and the proposer. No time and no clock in either. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/typed-au-vote-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/08-detail-untimed-member-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/typed-detail-untimed-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/typed-detail-untimed-1280x720.png` | PASS |
| 10 | Behaviour 8 | and an admin can vote on it. | `Grand Daron` taps the task, the field and `Voter` with `scripts/phone.sh` at 375 x 812. On a second task, 0, then the network cut, then 100 sent by Enter | `Ton vote 42` and `24 h`, in the sheet and in the list. 0 gives `Un nombre entier de 1 à 100`, the cut `Pas de réseau. Vérifie ta connexion et réessaie.`, Enter `Ton vote 100`. `Barbecue` gets no form. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/10-touch-vote-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/10-field-error-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/10-offline-375x667.png` | PASS |
| 15 | Invariant | `Tâches`: no scroll except one list of the same elements | 0, 1, 4, 7, 15, 18 and 23 tasks at the vote, at 375 x 667 and 1280 x 720. Ran the scan of `screen-fits.core.ts` on the three tabs and the open sheet with 18 tasks | The scan returns `[]` on every one, and reports a 3,000 px block added as a control. At 375 px the page is 667 px in 667 with 0, 1 and 4 tasks. From 7 the tasks alone make it scroll. The last row stops at the navigation bar. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/15-23-tasks-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/15-end-of-list-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/15-0-tasks-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0955/typed-au-vote-1280x720.png` | PASS |

## Notes

No row failed, and no new defect was seen.

The fix is in the row that `Classement` and `Moi` also draw. Both were opened once at 375 x 667 and looked right (`D1-other-Classement.png`, `D1-other-Moi.png`). The team list and the assistant screen were not opened.

At 1280 x 720 the three lists stand side by side and the page scrolls as one, so the title and the navigation leave with it. The repository's scan accepts it.

Tasks were added to the disposable local database with `psql`. The month was seeded again and the test clock released afterwards. The script that drove the screens heard no page error.

The spec links no design, so layout was judged from the screens alone.

## Verdict: PASS
