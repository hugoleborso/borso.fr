# Visual validation — Every board screen fits in one glance

- Continues: [`visual-validation-2026-12-22-2213.md`](visual-validation-2026-12-22-2213.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T22:58:53+00:00
- Tooling: agent-browser 0.45.0

Row checked: D17 of the report above, at commit `ae0e24931`. The assertion is the defect, and PASS means it is gone.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D17 | Seen (earlier report) | With a band on the coach, the moon joins the band, which looks misshapen | Coach with *Synchro en pause*, *Session expirée*, *Ce navigateur ne garde pas ta progression*, and each of the first two above the third, at the 17 sizes and insets of behaviour 6, in French and English. Count the pixels of the band's yellow within 6 px outside each band. Then the three other coaches, in French, with one and two bands. As a control, put the moon back by hand | Gone. The moon and the stars are not drawn while a band shows, and the edge of each band is clean. 0 yellow pixels outside a band in the 170 captures of the first coach and the 153 of the three others. With the moon put back, the same count finds 315 at 402×812 and 679 at 440×894. With no band the moon and the 16 stars are still in the sky. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D17-paused-402x812t0.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D17-paused-402x812t62.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D17-expiredAndNotkept-440x894t0.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D17-expired-375x667t20.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D17-none-440x894t62.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D17-typed-two-bands-440x894.png` | PASS |

## Notes

None.

## Verdict: PASS
