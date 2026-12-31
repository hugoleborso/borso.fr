---
date: 2026-12-29
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#261'
fix-commits: [self]
eradication-kind: check
eradication-paths: [scripts/hooks/checks/kaizen-judges-open-issues.core.ts, scripts/quality/quality-dashboard.core.ts, scripts/quality/sentry-issue-numbers.core.ts, scripts/quality/dashboard/live-datasets.json]
time-to-detect: 54 days
tags: [sentry, monitoring, quality, process]
zone: .claude/skills/after-task-kaizen/SKILL.md
recurs: none (no earlier entry is about an alert left open)
---

# Sentry: 9 repaired alerts are still open instead of 0

## User impact

The operator cannot tell a live failure from a dead one. The statuses were read
in Sentry on 2026-12-30, one alert at a time, and the repairs in the code. The
alerts are named by their Sentry number.

| Alerts | Seen | Expected |
| --- | --- | --- |
| 1, 2, 5, 6, 7, 8, 15, 16, 18, repaired | open | closed |
| 4, 9, 13, 17 and the 18 other refusals of Talos, silenced while the call still fails | open | open, which is their right state |
| 3, R, T, V, Y, whose cause is unknown | open | open |
| Q, S, 10, 19, still reported that day | open | open |
| N | closed by #345 | closed |

The first count said 31 repaired. It counted the silenced ones as repaired.

| Alert | Repair | Its author knew the number | The seven-day count existed |
| --- | --- | --- | --- |
| 1, 2, 5, 6, 8 | `c546bd036`, merged by #261 on 5 November | yes, « Sentry BORSOFR-1, 2, 6, 8 » and « BORSOFR-5 » in its message | no, it dates from 9 November |
| 7 | `e55214d69`, #278, 5 November | yes, in the dantotsu it edits | no |
| 15 | `d4e5fea9c`, #505, 15 December | no, the operator had sent a screenshot | yes |
| 16 | `a16f9f048`, #582, merged on 25 December | yes, « BORSOFR-16 » in its message | yes |
| 18 | `e01b5493b`, #582 | yes, in its spec | yes |

BORSOFR-16 is repaired in production. Since 25 December, 20 of the 8,580 sweeps
of Last Loop met one or two database refusals, and all 8,580 succeeded
(CloudWatch, measured on 31 December). That these refusals are `OC001` is
inferred.

## Causal chain

- 9 alerts are repaired and open.
  - because the kaizen that follows each merge ends its row on the commit. #505:

    ```md
    | 04 | post-merge | Creating an edition answered 500 in prod | … | fixed: d4e5fea9c, … |
    ```

    The inventories of #261, #278, #505, #532 and #582 hold 227 rows and name no
    alert.

    - because its instruction lists where a row comes from, and each source is
      written by the session or by GitHub. This is the line of defect, in
      `.claude/skills/after-task-kaizen/SKILL.md` at `d4e5fea9c`:

      ```md
      Catalogue **every** moment of friction, one row each, from these sources:
      ```

      - because the list was written on 3 May as « Inventory the PR », by an
        author who believed that a pull request holds everything its merge
        leaves to finish.

**Trigger.** Merge a repair, run the kaizen, then read the status of its alert
in Sentry. The replay gives Claude the instruction, the real merge and the list of
open alerts, in a checkout that ends at that merge.

## Root cause of occurrence

*Thought a pull request holds everything its merge leaves to finish, actually
the failure it repairs is also an issue in Sentry, which stays `unresolved`
until somebody closes it, even when the author of the repair never saw it.*
(Method)

The author was replayed with and without that fact, five times each
(`claude -p`, 31 December):

| Author | Without the fact | With it |
| --- | --- | --- |
| of the list of sources | 0 of 5 lists read the open issues | 5 of 5 |
| of #505, who repairs a 500 from a screenshot | 0 of 5 look for the alert | 5 of 5 find it and close it |
| of #261 and #582, who know the number | 10 of 10 put the closing after the deploy | 10 of 10 |

The last row says why the kaizen is the place. The authors who knew the number
leave the closing for after the deploy, and the kaizen is what runs then.

The specification of #450 holds the same belief. « Resolving the existing issues
in Sentry. They stop receiving events once this deploys. »

[Sentry's documentation](https://docs.sentry.io/integrations/source-code-mgmt/github)
says what closes an issue from a commit, « fixes <SENTRY-SHORT-ID> ». #345 wrote
it, and its two alerts closed three minutes after the merge.

## Detection failure causes

- **The 3S board:** it counted the alerts seen in the last seven days. A repaired alert is silent, so it left the count while open.
- **The review:** it compares the code with the behaviours of the spec, and none speaks of the alert.
- **The check after the merge of #582:** the session asked Sentry for its errors of the last 30 minutes. A repaired alert and a forgotten one both answer nothing.
- **Sentry's emails:** each rule names one error of Borsouvertures. BORSOFR-Q came back on 7 December and wrote to nobody.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| The kaizen judges every alert | ours, run on seven real merges | see *Countermeasure* |
| `Fixes BORSOFR-16` in the commit | [Sentry](https://docs.sentry.io/integrations/source-code-mgmt/github), used by #345 | closes N and Q. The author of #505 has no number to write |
| Refuse a pull request that cites an alert and closes none | ours, a hook | #505 passes, because it cites none |
| Count over 30 or 90 days | `search_issues`, 90 days at most | 11 of the 40 on 30 December. Silence still hides the others |
| Auto-resolve after 14 days of silence | [Sentry](https://docs.sentry.io/api/projects/update-a-project/), `resolveAge` of the project | closes Q and 10, whose defect was live. It is the same belief, automated |

## Countermeasure

The kaizen gives each alert a row, `repaired`, `open` or `closed`, and closes the
repaired ones. A repair counts when it was deployed after the last event, and
when the same failure would still reach Sentry. The merge message carries one
`Fixes` line for each of the nine.

The new kaizen was replayed three times on eight cases, the merges #261, #278,
#450, #505, #532, #582 and #597, and #582 again with BORSOFR-15, which #505 had
repaired (24 runs, 31 December). All 24 name exactly the repaired alerts, and
none closes a silenced one. Sentry reopens an alert closed too early at its next event. BORSOFR-16 waits at #582 for the next schema change, and the
kaizen of #597 closes it on the production figures above, three times of three.

## Eradication

A kaizen that leaves one alert without a row cannot open its pull request, in
any application. The same hook refuses a `repaired` row whose alert was not
closed in Sentry. Sentry numbers its alerts one after the other, so a skipped
one shows as a gap, whatever the date of its last event.

The board no longer has a window on open alerts. It counts the status, and its
builder refuses a snapshot that skips a number.

**Reference:** the commit rewriting this file.

```diff
-      "title": "Unresolved Sentry issues, live",
-        "period": "30d",
```

`git grep -n '"period"\|period:' scripts/quality .claude/skills/quality-dashboard`
finds the windows left. They count errors, which are a rate.

| Way | Run | Result |
| --- | --- | --- |
| refuses a repaired issue left open in Sentry | `scripts/hooks/checks/kaizen-judges-open-issues.core.test.ts` | refused |
| names the quiet issue whose number is skipped | `scripts/hooks/checks/kaizen-judges-open-issues.core.test.ts` | refused |
| refuses a kaizen that never read Sentry | `scripts/hooks/checks/kaizen-judges-open-issues.core.test.ts` | refused |
| refuses a snapshot that forgets an issue which went quiet | `scripts/quality/quality-dashboard.core.test.ts` | refused |
| A new alert after the last merge, before the next one | `docs/operator-backlog/sentry-tells-of-each-new-or-returned-issue.md` holds the rule to create | passes |
| A kaizen whose title is not « docs: lessons from PR » | `scripts/hooks/checks/kaizen-judges-open-issues.core.ts`, read | passes |
