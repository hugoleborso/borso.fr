# Technical validation — A group of friends scores its January 2027 "mois des darons"

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/mois-du-daron-ab72e8-eiombm
- Base: a4751597a99781248c427dc5ffb70139b451c3fe
- Run at: 2026-12-23T14:50:44Z
- Round: 1
- Reviewed: 41565d9f0dafad5959dfdcc96c4fc5f55863bb39
- Touched workspaces: `@borso-app/mois-des-darons` (new), the repository root (`scripts/`, `.github/`, `docs/`, root configuration)

2 use cases routed to /visual-validation; out of scope for this report. They are the camera capture of a photo and the arrival of a push on a device. Layout at 375 px, scrolling and motion are out of scope too.

`main` was merged into the branch above the base (`e02b79646`). The feature's files come from the first-parent log, 560 files. Out of scope rows and pure deferrals of the spec have no row. Paths starting with `api/`, `site/`, `domain/`, `cdk/` or `test/` are relative to `apps/mois-des-darons/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Q Editions, step 10 | One month, frozen from 1 February Paris time | domain/competition-phase.core.ts:3 | `COMPETITION_STARTS_AT = new Date('2027-01-01T00:00:00+01:00')`, `COMPETITION_ENDS_AT = new Date('2027-02-01T00:00:00+01:00')` | PASS |
| A02 | Q Limits | Once, daily, weekly, unlimited, on Paris days and Monday weeks | domain/task-limit.core.ts:13 | `daily: selectParisDay`, `weekly: (instant) => selectMondayOfWeek(selectParisDay(instant))`, `unlimited: () => null` | PASS |
| A03 | Q Who sees a proof | Every member, or admins and author, enforced by the API | api/src/successes/successes.service.ts:108 | `const [success, viewer] = await Promise.all([getSuccessRow(successId), getViewer(viewerId)]); return await mintPhotoReadAddress(getReadableProofKey(success, viewer))` | PASS |
| A04 | Q Admins at the start, First admin | An SSM parameter read at run time, in production only | cdk/lib/stack.ts:136 | `? { FIRST_ADMIN_PARAMETER } : { FIRST_ADMIN_PSEUDO: PREVIEW_FIRST_ADMIN_PSEUDO }` | PASS |
| A05 | Q Points goal, step 1 | "Everyone can see each member's goal", "Visible to all" | api/src/standings/ranking.core.ts:18 | Another member reads a goal only through `rankMembers(successes)`, which holds members with a valid success. The only other route with it, `GET /api/members`, is for admins. **Failing case, run against Postgres:** `Papa Poule` sets his goal to 7531 on 28 December. `Cousin Tournevis`, not an admin, reads `/api/me`, `/api/tasks`, `/api/successes`, `/api/standings` (200) and `/api/members` (403) on 28 December and on 4 January. No answer holds 7531. Before 1 January no goal is visible to any other member | FAIL (blocking) |
| A06 | Q Points goal | Locked on 1 January | api/src/me/me.service.ts:46 | `const isLockedOncePicked = selectPhase(now) === 'running'; const save = isLockedOncePicked ? saveFirstGoal : saveGoal` | PASS |
| A07 | Q When the goal is asked | After sign-up, never on the form | site/src/components/organisms/entrance-form.core.ts:15 | `{ mode: 'sign-up', pseudo: '', password: '' }`, then root-page.core.ts:15 `return isGoalAsked && phase !== 'over' ? 'goal' : 'screen'` | PASS |
| A08 | Q Name | « Mois des darons », slug `mois-des-darons` | cdk/lib/stack.ts:21 | `` FIRST_ADMIN_PARAMETER = `/${APP_SLUG}/first-admin-pseudo` ``, synthesised as `/mois-des-darons/first-admin-pseudo` (cdk/test/stack.test.ts:208) | PASS |
| A09 | Q Own proposal | An admin's vote on it counts | api/src/tasks/votes.service.ts:27 | `upsertVote(executor, { taskId, adminId: reading.viewerId, ... })`, with no check on the proposer | PASS |
| A10 | Q Alerting admins | A push to every admin at each proposal | api/src/notifications/notifications.service.ts:126 | `const devices = await listSubscriptionsOfMembers(await listAdminIds())` | PASS |
| A11 | Q Votes while open, How many voted | Hidden, only the own vote is given | api/src/tasks/task-view.core.ts:81 | `if (status.kind !== 'voting') return { ...facts, status, votes: ... }`, otherwise `ownVote` alone | PASS |
| A12 | Q Vote scale, Goal bounds | 1 to 100, and 1 to 9,999 | domain/input-bounds.core.ts:20 | Held by input-bounds.core.test.ts:7: `votePoints` is `{ minimum: 1, maximum: 100 }`, `goalPoints` is `{ minimum: 1, maximum: 9_999 }` | PASS |
| A13 | Q Refusing a success | One admin, a reason, points leave at once, limit not used | api/src/successes/successes.repository.ts:77 | `isNull(successTable.refusedAt)` in the count, and `.set(refusal).where(and(eq(successTable.id, successId), isNull(successTable.refusedAt)))` | PASS |
| A14 | Q How a vote closes | Derived at read, nothing scheduled | domain/task-status.core.ts:21 | `const closesAt = new Date(submittedAt.getTime() + VOTE_DURATION_MILLISECONDS)` | PASS |
| A15 | Q One refusal, Rounding | The mean of the points votes, half up | domain/task-status.core.ts:12 | `Math.round(amounts.reduce((sum, amount) => sum + amount, 0) / amounts.length)` over points votes only | PASS |
| A16 | Q All admins voted before 24 h | Wait | domain/task-status.core.ts:22 | `if (now.getTime() < closesAt.getTime()) return { kind: 'voting', closesAt }` | PASS |
| A17 | Q MCP server, What an assistant cannot do, Success with a photo | Same services, with written exclusions | api/src/mcp/tool-coverage.core.ts:19 | `'PUT /api/me/photo': NO_IMAGE`, `'PUT /api/members/:id/admin': ADMIN_RIGHTS_AND_PASSWORDS` | PASS |
| A18 | Q Who reads a refusal's reason | Author and admins | api/src/successes/success-view.core.ts:56 | `if (success.refusalReason === null \|\| !isAuthorOrAdmin(success, viewer)) return facts` | PASS |
| A19 | Q No goal on 1 January | One pick, then locked | api/src/members/members.repository.ts:48 | `.where(and(eq(authUserTable.id, memberId), isNull(authUserTable.goalPoints)))` | PASS |
| A20 | Q Removing an admin | Never oneself, never the first admin | api/src/members/admin-change.core.ts:12 | `if (target.id === actorId) throw ... 'own-admin-rights'; if (target.isFirstAdmin) throw ... 'first-admin-protected'` | PASS |
| A21 | Q Sign-in | Pseudo and password through the shared factory | api/src/accounts/accounts.service.ts:58 | `await signUpWithPseudo(input, requestHeaders)`. The factory sets `useSecureCookies: false`, so the cookie keeps the name the session check looks for | PASS |
| A22 | Q Lost password | An admin gives one, except the first admin's | api/src/members/admin-change.core.ts:20 | `const isPossiblyFirstAdmin = firstAdminKey === null \|\| firstAdminKey === targetPseudoKey` | PASS |
| A23 | Q Refusing after 31 January | Frozen | api/src/successes/successes.service.ts:96 | `assertCompetitionIsOpen(reading.now)` | PASS |
| A24 | Q Who is ranked | Members with a valid success, equal points sharing a rank | api/src/standings/ranking.core.ts:25 | `rank: totals.filter((other) => other.points > points).length + 1` | PASS |
| A25 | Q Testing January in December | A cookie clock whose route is absent in production | api/src/helpers/clock/request-clock.environment.ts:12 | `return process.env.ALLOW_TEST_SEED === TEST_SEED_FLAG_ON`, which app.ts:69 reads before mounting the test routes | PASS |
| A26 | Q Photos on a developer machine | A local folder answering the same calls | api/src/photos/local-photo-store.adapter.ts | photos.controller.test.ts:117 drives it: a PUT of another type answers 403, an unknown photo 404 | PASS |
| A27 | Records shown | Six records, a tie naming the first and counting the others | api/src/standings/records.core.ts | records.core.test.ts:30 lists the six kinds, each with `sharedWith` | PASS |
| A28 | Screens, Classement | "a tap on a day names who scored what" | site/src/components/organisms/DayCalendar.tsx:124 | `<span className="sr-only min-w-0 flex-1 truncate ... lg:not-sr-only lg:truncate">{success.taskTitle}</span>`. **Failing case:** on a 375 px phone, a tap on 4 January shows « Papa Poule 30 ». The task « Trier le garage » is on the page for a screen reader only. The answer carries `taskTitle` for this, and the audience is "on their phones". If only the points were meant, the spec needs that word | FAIL (blocking) |
| A29 | Screens, Tâches, C'est fait | A daily task opens again at the Paris midnight | site/src/routes/DeclarePage.tsx:58, site/src/routes/FeedPage.tsx:34 | `now: competition.now` is the instant of the last `/api/me` read, while TasksPage.tsx:39 ticks through `useCompetitionNow`. **Failing case:** the app is opened at 23:58 on 12 January with a daily task done that day and kept in front. At 00:01, « C'est fait » still shows it as done and it cannot be picked, though the API would accept it. Coming back to the app reads the time again | FAIL (non-blocking) |
| A30 | Database changes | The tables listed, and no other of the app's own | api/src/database/migrations/0000 to 0004 | `PRIMARY KEY("task_id","admin_id")` on `task_vote`, `PRIMARY KEY("task_id","member_id")` on `member_task`, `"endpoint" text PRIMARY KEY` | PASS |
| A31 | Types, routes | The routes of the table | test/route-gates.test.ts:24 | `expect([...new Set(served)].toSorted()).toEqual(Object.keys(GATES).toSorted())` at line 119. `DELETE /api/notifications/subscription` is open to members, where the spec says admin. See Notes | PASS |
| A32 | Files to change | Registration files carry the app's name | .github/path-filters.yml:44, commitlint.config.js:39, knip.json:69, docs/VOCABULARY.md:20 | `mois-des-darons: 'apps/mois-des-darons/**'` | PASS |
| A33 | Files to change | Operator backlog with the exact SSM command | docs/operator-backlog/mois-des-darons-first-admin.md | `aws ssm put-parameter --region eu-west-3 --type String --name /mois-des-darons/first-admin-pseudo --value 'PSEUDO'` | PASS |
| A34 | Files to change | Private bucket per stage, emptied outside production, `infra/shared` unchanged | cdk/lib/stack.ts:85 | `blockPublicAccess: BlockPublicAccess.BLOCK_ALL`, `isProduction ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY`, `autoDeleteObjects: !isProduction` | PASS |
| A35 | Visual direction, ADR | Anton and Archivo, self-hosted | site/src/main.tsx:2 | `import '@fontsource-variable/archivo/wght.css'`, `import '@fontsource/anton/latin-400.css'` | PASS |
| A36 | Zero-defect strategy | An unreadable parameter leaves the app running and adds a field | api/src/helpers/secrets/parameter-store.adapter.ts:24 | `addWideEventFields({ 'parameter_store.failed_parameters': [parameterName], ... }); return null` | PASS |
| A37 | Plan | spec amended after the plan; files taken from the diff | plan.md:26 | The plan still says "Goal of a late sign-up, Set by sign-up". The spec now asks it after sign-up, and the code follows the spec | PASS |
| A38 | Plan slices 1 and 16 | The README image shows the app | README.md:24 | `alt="The apps on a phone: ... Archipel and Mois des darons"`, but `docs/assets/readme/hero.jpg` is not in the diff and shows eight phones, none of them this app. The alternative text is untrue, and it is what satisfies `check-app-registration.sh` | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <482 changed files>` | exit 0, nothing printed | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` and an assertion grep on the changed files | Only test titles, `expect.any(...)` and prose match | PASS |
| B03 | Standards checklist (08): "a size in the page's flow is built on `svh`, never `dvh`" | read in full | `lg:h-[calc(100dvh-8.5rem)]` at site/src/components/organisms/DeclareSuccessForm.tsx:90, a section in the flow; Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist (05): "a control taking a drag or a slide writes nothing on `pointerdown`" | read in full | `onPointerDown={follow}` at site/src/components/organisms/RaceChart.tsx:69, on a `touch-pan-y` area. A vertical swipe that starts on the chart changes the day and the rival shown. It writes view state only; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B05 | Standards checklist (01): "a definition in a `VOCABULARY.md` ... still true" | read in full | "It lasts until the member disconnects the assistant or an admin gives them a new password" at VOCABULARY.md:291. A grant also ends after `REFRESH_TOKEN_LIFETIME_DAYS = 90` without renewal (api/src/oauth/oauth-server.core.ts:13) and when an old refresh token comes back (api/src/oauth/INVARIANTS.md); Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B06 | Visible text goes through i18n (CLAUDE.md, hard rules) | read in full | `{ key: 'monday', initial: 'L' }` at site/src/components/organisms/DayCalendar.tsx:17; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B07 | Standards checklist (01): "each test named under a rule asserts that rule" | every `Held by` title of the 13 `INVARIANTS.md` searched in its test file | All titles resolve. The API and domain ones were read against their assertions | PASS |
| B08 | Standards checklist (04, 11): multi-table writes in one transaction, atomic rate limit, no derived shape in a repository | read in full | accounts.repository.ts:52 and oauth.repository.ts:98 each wrap their deletes in `transaction`, accounts.repository.ts:32 counts in one upsert | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed a4751597a99781248c427dc5ffb70139b451c3fe --coverage --reporter=verbose` | 0. 147 files, 936 tests, 100% of branches (631), functions (502) and lines (1,220) | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed a4751597a99781248c427dc5ffb70139b451c3fe --reporter=verbose` | 0. 26 files, 186 tests, among them `test/competition-month.test.ts` and `test/route-gates.test.ts` | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh a4751597a99781248c427dc5ffb70139b451c3fe apps/mois-des-darons` | 1. No mutant is tested. Stryker stops at its dry run: `readPushCapabilities needs the push manager... window is not defined`. `vitest.mutation.config.ts` runs the `pure` project with `environment: 'node'`, and it includes `site/src/**/*.adapter.test.ts`. Under that config 5 files fail: `display-mode`, `modal-dialog`, `photo-encoding`, `photo-preview` and `push-subscription`. pragma, talos and last-loop-lepin set `jsdom` there. CI runs the same script | FAIL (blocking) |
| C04 | @borso-app/mois-des-darons | The 115 `.core`, `.utils` and `.adapter` files of the 116 graded, through `stryker run`, with `environment: 'jsdom'` set for the run then restored | 1. 21 surviving mutants, listed below the table. The 116th, `site/src/lib/countdown.hook.ts`, passes through the script as shipped, 7 mutants of 7 killed | FAIL (blocking) |
| C05 | root | `bash scripts/check-pure-modules-have-callers.sh`. No test names this script, so it was run itself | 0. "every pure module has a caller outside its test" | PASS |
| C06 | other apps | Lockfile: `git diff ... -- pnpm-lock.yaml` | No run needed. It adds the importer and two font packages, and no other app's resolved dependency moves | PASS |
| C07 | @borso-app/mois-des-darons | Every `*.utils.ts` has a sibling test the runner picks up | All six do: `oauth-code-claim`, `oauth-path-alias`, `token-hash`, `temporary-password`, `race-chart`, `day-label` | PASS |

Survivors of C04. Those marked (hand) were also applied by hand, and the site suite (427 tests) or the task suite (35 tests) stayed green.

- `api/src/__test/test-seed.core.ts` 100:46, 101:15, 101:24, 145:26, 158:29
- `api/src/tasks/task-tool.core.ts` 84:11, the early return for a task not adopted (hand)
- `site/src/components/molecules/success-row.core.ts` 35:49
- `site/src/components/organisms/countdown-panel.core.ts` 15:33, `=== 'adopted'` becomes `!==`. The test holds two adopted tasks and two others, so both answers are 2 (hand)
- `site/src/components/organisms/day-calendar.core.ts` 68:69, `days.at(-1)` becomes `days.at(+1)`. The test holds two days (hand)
- `site/src/components/organisms/feed-board.core.ts` 57:22
- `site/src/components/organisms/race-chart.utils.ts` 66:15, 66:32 (hand), 111:72
- `site/src/components/organisms/task-board.core.ts` 73:12
- `site/src/lib/consent-request.core.ts` 40:70
- `site/src/lib/photo-encoding.adapter.ts` 19:41, `createElement('canvas')` becomes `createElement('')` (hand)
- `site/src/lib/push-subscription.adapter.ts` 82:29, 82:69 (82:69 by hand)
- `site/src/lib/queries/task-cache.core.ts` 20:21
- `site/src/lib/task-choice.core.ts` 43:26, 44:28, the filter that keeps the declarations of this task only (44:28 by hand)

The run printed 21 more, all in `api/src/helpers/observability/database-span.core.ts` and `error-reporting.adapter.ts`. They are left out as artefacts of the run: the four applied by hand each fail a test.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Step 1: pseudo and password, then signed in | `opens an account with no goal yet and signs its owner in`, accounts.controller.test.ts:30: `expect((await readMe(browser)).member).toEqual(member)` | PASS |
| D02 | Step 1: then invited to pick a goal, now or later | `invites a new member to pick a goal, and lets them leave it for later`, RootPage.test.tsx:114: `findByLabelText('Points')`, then `Plus tard` | PASS |
| D03 | Step 1: everyone can see each member's goal | None for a member with no valid success. `ranks who declared, with a goal or without...`, standings.controller.test.ts:42, reads the goal of a ranked member only. The failing case is in A05 | FAIL (blocking) |
| D04 | Step 1: the owner changes it until 1 January Paris time, then it locks | `refuses a change from the Paris midnight of 1 January, and keeps the goal`, me.controller.test.ts:70: `toBe('goal-locked')`, goal still 300 | PASS |
| D05 | Step 2: a profile photo from the files | `shows the portrait to every member and to no visitor`, photos.controller.test.ts:51, and `makes the uploaded photo the portrait`, PortraitPicker.test.tsx:41 | PASS |
| D06 | Step 3: propose with title, detail and limit, open 24 h | `puts the task of any member to the vote for 24 hours`, tasks.controller.test.ts:15: `expect(Date.parse(closesAt) - Date.parse(task.submittedAt)).toBe(DAY_MILLISECONDS)` | PASS |
| D07 | Step 3: every admin with alerts on is sent a push that opens the vote | `reaches each device of each admin, first admin included, and opens the vote`, notifications.controller.test.ts:65: `toHaveLength(3)` and the `url` of the task | PASS |
| D08 | Step 4: 1 to 100 points | `refuse an amount out of bounds...`, votes.controller.test.ts:235: 101 answers 400 | PASS |
| D09 | Step 4: the vote can change while open | `lets an admin change their vote while it is open, and keeps the last one`, votes.controller.test.ts:83: `status: { kind: 'adopted', points: 73 }` | PASS |
| D10 | Step 4: amounts and refusals hidden, API included, own vote only | `shows no amount, refusal, count or voter in any answer but the own vote...`, votes.controller.test.ts:138: `not.toMatch(/"points"\|refusal\|"votes"\|.../u)` | PASS |
| D11 | Step 5: moves after 24 h, and everyone sees who voted what | `adopts the task on the mean of the points votes and names each vote to everyone`, votes.controller.test.ts:59 | PASS |
| D12 | Step 6: declare from 1 January, counts at once, photo or not | `counts at once for the points of the task...`, successes.controller.test.ts:56, and `takes no success before 1 January, then counts one at once`, competition-month.test.ts:132 | PASS |
| D13 | Step 7: the feed, the leaderboard and the records include it | standings.controller.test.ts:42 for ranking and records, successes.controller.test.ts:68 for the feed: `toEqual([success])` | PASS |
| D14 | Step 8: a refusal needs a reason, points leave at once | `needs a reason...`, successes.controller.test.ts:315 (400), and `drops the points of a refused success at once...`, standings.controller.test.ts:84 | PASS |
| D15 | Step 8: the author reads the reason and declares again | `gives its author the reason of a refusal and the way to declare again`, FeedBoard.test.tsx:85, and successes.controller.test.ts:283 | PASS |
| D16 | Step 9: an assistant proposes each idea as the member, admins alerted | `proposes each one as the member, and alerts the admins`, mcp.controller.test.ts:107: `proposedBy: { memberId: member.id }`, `toHaveLength(titles.length)` | PASS |
| D17 | Step 10: read-only and final from 1 February | `refuses each write after the end, even to the first admin`, route-gates.test.ts:135: `'409 competition-over'` on each write | PASS |
| D18 | Edge: one refusal and a points vote, adopted without the refusal in the mean | `leaves a single refusal out of the mean`, task-status.core.test.ts:42: `points: 15` | PASS |
| D19 | Edge: one refusal alone, or no vote, discarded | `discards the task after 24 hours with $situation`, task-status.core.test.ts:70: `reason: 'no-points-vote'` | PASS |
| D20 | Edge: a second refusal closes early and reveals the votes | `discards the task and reveals the votes at the second refusal, then takes no vote`, votes.controller.test.ts:109 | PASS |
| D21 | Edge: an admin alone sets the value, on their own proposal too | `counts the first admin's vote on their own proposal, which sets the value alone`, votes.controller.test.ts:98: `points: 12` | PASS |
| D22 | Edge: a member with no goal is ranked without one | standings.controller.test.ts:42: `goalPoints: null` at line 66 | PASS |
| D23 | Edge: a first goal can be picked in January, once | `lets a member with no goal pick one during the month, then locks it`, me.controller.test.ts:80 | PASS |
| D24 | Edge: two declarations at the same instant | `writes one success and refuses the other`, successes.controller.test.ts:150: `toBe('limit-reached')`, `toHaveLength(1)`. The site words it « Déjà fait... » | PASS |
| D25 | Edge: Paris days, weeks from Monday | `opens a new weekly period on Monday at the Paris midnight`, task-limit.core.test.ts:19, and the daily one at line 14 | PASS |
| D26 | Edge: a success counts for the day it is declared | `puts a success on its Paris day, on each side of midnight`, calendar.core.test.ts:44 | PASS |
| D27 | Edge: a refused success does not use up its limit | `lets the author declare again on the same day, and counts the new one`, successes.controller.test.ts:283 | PASS |
| D28 | Edge: the new declaration counts for its own day | `takes the points back when an admin refuses...`, competition-month.test.ts:151: `['2027-01-01', 40], ['2027-01-02', 40]` | PASS |
| D29 | Edge: the reason goes to the author and the admins only | `gives the reason to the author and to the admins, and to nobody else`, successes.controller.test.ts:253: `not.toHaveProperty('refusalReason')` | PASS |
| D30 | Edge: an alert reaches current admins only | `no longer reaches an admin who lost the right, nor a device that was removed`, notifications.controller.test.ts:94 | PASS |
| D31 | Edge: signing out removes the device | (none found). The rule is `await forgetDevice()` at site/src/lib/queries/account.queries.ts:121. `signs out and leaves for the standings`, MePage.test.tsx:108, runs with no subscribed device. **Checked:** with that line deleted, all 427 site tests pass, and the signed-out phone would keep receiving the admin alerts | FAIL (blocking) |
| D32 | Edge: a push that fails never fails the proposal | `never fails the proposal, even when no alert can be prepared`, notifications.controller.test.ts:139, and line 157 for a silent service | PASS |
| D33 | Edge: an expired device is forgotten | `forgets a device its push service calls expired, keeps one that failed...`, notifications.controller.test.ts:121 | PASS |
| D34 | Edge: a changed limit keeps past successes and counts the valid ones | `counts the successes already there when an admin changes it, and keeps them`, successes.controller.test.ts:139 | PASS |
| D35 | Edge: equal points share a rank | `gives equal points one rank...`, ranking.core.test.ts:33: `[1, 'Élan'], [1, 'Fanfan'], [3, 'Zébulon']` | PASS |
| D36 | Edge: an admins-only proof, 403 for others, who see it exists | `shows a private proof to its author and to an admin, and to no stranger nor former admin`, successes.controller.test.ts:204: 403 and `'admins-only'` | PASS |
| D37 | Edge: a former admin loses private proofs at the next request | Same test, after `giveAdminRight(admin.member.id, false)` at line 215 | PASS |
| D38 | Edge: JPEG, 1,600 px on the long side | `draws the decoded photo at its reduced size over white, and hands over a JPEG`, photo-encoding.adapter.test.ts:49 | PASS |
| D39 | Edge: the location is removed | **structural:** photo-encoding.adapter.ts:19 draws on a new canvas and encodes it again, so no metadata of the file is copied | PASS |
| D40 | Edge: empty states offer the next action | FeedBoard.test.tsx:112, RootPage.test.tsx:143 (« Tout reste à faire »), task-board.core.test.ts:81 | PASS |
| D41 | Assistants: rules hold through the same services | `goes from the vote to the ranking, and a refusal takes the points back`, mcp.controller.test.ts:152 | PASS |
| D42 | Assistants: an open vote gives only the own vote | mcp.controller.test.ts:237: `not.toMatch(FOREIGN_VOTE)` over each read tool | PASS |
| D43 | Assistants: a proof is only its access state | `appears to an assistant only as its access, never with an address`, mcp.controller.test.ts:271 | PASS |
| D44 | Assistants: a member calling an admin tool is refused | `are those of its member, who is refused by each admin tool`, mcp.controller.test.ts:293 | PASS |
| D45 | Assistants: a lost admin right ends at the next call | mcp.controller.test.ts:300 | PASS |
| D46 | Assistants: a disconnection ends access at the next call | mcp.controller.test.ts:334: `rejects.toThrow('invalid_token')` | PASS |
| D47 | Assistants: a new password ends access at the next call | mcp.controller.test.ts:341 | PASS |
| D48 | Assistants: a route with no tool and no reason fails a test | `leave no route without a tool or a written reason to have none`, tool-coverage.test.ts:19 | PASS |
| D49 | Error: pseudo taken, whatever its case | accounts.controller.test.ts:47: `toBe('pseudo-taken')` | PASS |
| D50 | Error: one answer for a wrong pseudo or password | accounts.controller.test.ts:116: four times `'sign-in-refused'` | PASS |
| D51 | Error: too many attempts | accounts.controller.test.ts:130 (sign-in) and 91 (sign-up): 429 | PASS |
| D52 | Error: any write after the end, "le mois est terminé" | route-gates.test.ts:135, and TasksPage.test.tsx:209: `'Le mois est terminé.'` | PASS |
| D53 | Error: declaring before the start | successes.controller.test.ts:103: `'competition-not-started'` | PASS |
| D54 | Error: a goal changed in January | me.controller.test.ts:70 | PASS |
| D55 | Error: a refusal with an empty reason | successes.controller.test.ts:318: 400, and FeedBoard.test.tsx:94 | PASS |
| D56 | Error: notifications blocked | `says the browser blocks them and stops offering the switch`, AlertsToggle.test.tsx:98 | PASS |
| D57 | Error: voting on a closed vote | votes.controller.test.ts:122: `'vote-closed'` | PASS |
| D58 | Error: a non-admin on an admin route | `answers 403 to a member on each admin route`, route-gates.test.ts:128 | PASS |
| D59 | Error: an unreadable photo | photo-encoding.adapter.test.ts:67: `toBeInstanceOf(UnreadablePhotoError)` | PASS |
| D60 | Error: a failed upload keeps the form, offers to try again and declares nothing | `keeps the photo and the box when the upload fails, then sends the declaration last`, DeclareSuccessForm.test.tsx:75 | PASS |
| D61 | Error: a proof uploaded by somebody else | `refuses the proof of another member, a portrait, and a photo never uploaded`, successes.controller.test.ts:227: `'photo-not-owned'` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `declareSuccess` (api/src/successes/successes.service.ts:74) | Check-then-write on the limit | Each transaction first upserts the `member_task` primary key: `.onConflictDoUpdate({ target: [memberTaskTable.taskId, memberTaskTable.memberId] ...`. The second waits, or aborts and is retried on DSQL. Concurrent tests at successes.controller.test.ts:150 and 164, conflict test at 178 | PASS |
| E02 | `castVote` (api/src/tasks/votes.service.ts:23) | Check-then-write on "still open" | `lockSubmittedAt` reads the task row `.for('update')`, then the vote is upserted on `(task_id, admin_id)`. The repository's DSQL note says such reads conflict at commit. Concurrent test at votes.controller.test.ts:168 | PASS |
| E03 | `didRefuseSuccess` (api/src/successes/successes.repository.ts:94) | The first refusal stands | One conditional update: `where(and(eq(successTable.id, successId), isNull(successTable.refusedAt))).returning(...)`. Tested one after the other at successes.controller.test.ts:293 | PASS |
| E04 | `didSaveMissingGoal` (api/src/members/members.repository.ts:45) | One first goal in January | Conditional update on `isNull(goalPoints)`. Concurrent test at me.controller.test.ts:89: `[200, 409]` | PASS |
| E05 | `updateGoal`, `updatePortrait`, `updateAdminRight` (members.repository.ts:33) | Check-then-write | Single-row updates by primary key, last write wins. The admin rules read no row another request must not change | PASS |
| E06 | Sign-up (Better Auth, `auth_user`) | One account per pseudo | Inline `UNIQUE("username")`, granted by ADR-2026-12-19T1234. Concurrent test at accounts.controller.test.ts:54: `[201, 409, 409, 409]` | PASS |
| E07 | `didReplacePassword` (accounts.repository.ts:52) | Password, sessions and grants together | One transaction. Conflict test at members.controller.test.ts:153 | PASS |
| E08 | `countAccountAttempt` (accounts.repository.ts:31) | Rate limit across instances | One upsert: `CASE WHEN ... THEN 1 ELSE count + 1 END`, with `returning` | PASS |
| E09 | `insertTask`, `didUpdateTaskLimit` (tasks.repository.ts:33) | Check-then-write | An insert under a random key and a single-row update. No rule limits either | PASS |
| E10 | `upsertSubscription`, `deleteSubscriptionOfMember`, `deleteSubscriptions` (notifications.repository.ts:11) | One row per device | Primary key `endpoint`, upserted in one statement | PASS |
| E11 | `insertVapidKeyPairUnlessPresent` (notifications.repository.ts:59) | One key pair per stage | Primary key 1 with `.onConflictDoNothing()`. Concurrent test at notifications.controller.test.ts:55 | PASS |
| E12 | OAuth code and refresh token | A code buys one grant | Concurrent test at oauth.controller.test.ts:240: `[200, 400]` and one grant | PASS |
| E13 | `didDeleteGrant` (oauth.repository.ts:98) | Disconnection against a late token | One transaction, and a token needs a live consent (`innerJoin` at line 46). Test at bearer-session.middleware.test.ts:85 | PASS |
| E14 | `ensureProtectedResource` (oauth.repository.ts:23) | One resource row | `UNIQUE("identifier")`, granted by the same ADR, with `.onConflictDoNothing()` | PASS |
| E15 | Seed writes (api/src/__test/test-seed.repository.ts:17) | Concurrent seeds | A test route, absent in production (cdk/test/stack.test.ts:223). No rule applies | PASS |
| E16 | `cachedPseudos` (api/src/members/first-admin.service.ts:12) | Per-process state | 60 seconds per instance, as the plan records. The spec states no delay, and a failed read is not cached | PASS |
| E17 | `cachedDatabase`, `cachedClient`, `loadInstance`, `isColdStart` | Per-process state | Clients and a cold-start flag. No rule of the spec reads them | PASS |

## Blocking findings

- A05 — Before a member has a valid success, no other member can see their goal, though the spec says everyone can.
- A28 — On a phone, a tap on a calendar day shows who and how many points, and hides the task.
- C03 — The mutation gate stops before testing any mutant, because its config runs five DOM tests under `node`.
- C04 — Behind that stop, 21 mutants survive in the gated files.
- D03 — No test reads the goal of a member who has no valid success (same cause as A05).
- D31 — No test holds "signing out removes the device".

## Non-blocking findings

- A29 — « C'est fait » and the feed keep the time of the last `/api/me` read, so a daily task stays closed after midnight while the app stays in front.
- A38 — The README image's alternative text names the app, and the image does not show it.
- B03 — `dvh` on a section in the flow, in `DeclareSuccessForm.tsx`.
- B04 — The race chart changes its day and rival on `pointerdown`.
- B05 — The definition of an assistant grant leaves out its two other ends.
- B06 — The weekday initials of the calendar are written in the component, outside i18n.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The spec marks `DELETE /api/notifications/subscription` as admin, and the code opens it to any member for their own device. That lets a former admin remove theirs. Should the spec say so?
- While the first-admin parameter is missing or unreadable, every new password is refused with `first-admin-protected` (admin-change.core.ts:20). Should the spec say so?
- The title of the push, « Nouvelle tâche au vote », is a constant in `api/src/notifications/notifications.core.ts`. The API has no catalogue. Is that the intended home for sent text?
- ADR-2026-12-19T1234 records as unverified that Aurora DSQL enforces an inline `UNIQUE` from the first row. E06 and E14 rest on it, and only local Postgres was run here.
- `RootPage.test.tsx:159` finds the task title of a calendar day although phones hide it, because jsdom applies no stylesheet. A28 needs a check in a browser.

## Verdict: FAIL
