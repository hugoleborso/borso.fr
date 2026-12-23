# Friction inventory of PR #568

Swept in the shipping session, `session_01K69KnBrWWwbwxeAuoSQe7G`, which held 190,346 tokens after the merge, under the 250,000 threshold.

Sources: the 13 friction logs the merge added, the operator's messages of the session, the 47 commits, the two red CI runs and the seven validation reports. No other `kaizen` pull request was open. The merge had no review comment.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | implementation | A plan table named no README hero and no Sentry line | `technical-conception-01` 00:42 | The table of `docs/adding-a-fullstack-app.md` is kept by hand | row 02 | fixed: this pull request, both rows added |
| 02 | ci | `build` red: the new app missing from `SINGLE_PAGE_APPS` | ci run 51390471887 | The comparison ran in `infra/cdk`, which adding an app does not change | row 03 | dantotsu: the-app-lists-only-ci-compared |
| 03 | ci | `commitlint` red on the commits written before the rename | ci run 51390047935 | The scope list was a copy of `apps/`, and each commit was linted alone | row 02 | merge into the-app-lists-only-ci-compared |
| 04 | validation | Three visual rounds on a pseudo cut in the feed, the race and the header | reports 1427, 1538, 1607, 1624 | The first fix limited the letters, and width depends on which letters | none, the only free name shown at display size (inferred) | knowledge: a-name-fits-by-its-measure-not-its-length |
| 05 | validation | Chrome drew an ellipsis while `scrollWidth` equalled `clientWidth` | `visual-validator` 16:46 | Both round to whole pixels | row 04 | merge into a-name-fits-by-its-measure-not-its-length |
| 06 | validation | Two push rows left UNVERIFIABLE, then a real push received twice | `visual-validator` 16:19 and 16:46 | The knowledge entry stated one date's failure as a law | `headless-chromium-has-no-push-service.md` | knowledge: headless-chromium-has-no-push-service |
| 07 | validation | A device subscribed seconds earlier was answered as expired, 1 run of 3 | `visual-validator` 16:19 | Unknown | row 06 | merge into headless-chromium-has-no-push-service |
| 08 | validation | Stryker's dry run failed with `window is not defined` | `technical-validator` 14:33 | The mutation config ran the site's adapters under node | the other apps use jsdom | fixed: in #568 |
| 09 | validation | `publish-screenshots.sh` refused the validator's worktree | `visual-validator` 14:44 | The standard told whoever read it to publish, and the skill publishes | `visual-validation/standard.md` | fixed: this pull request, the standard says the skill does it |
| 10 | validation | `find role button --name Refuser` found nothing, the snapshot said REFUSER | `visual-validator` 14:44 | CSS capitals | none | no-op: already in agent-browser-cli-quirks, *`find` and `text=` match the DOM text* |
| 11 | validation | `phone.sh touch` needs the page already open | `visual-validator` 15:48 | The probe drives the open page by design | none | no-op: its message says so |
| 12 | validation | A goal was hidden until its member had scored | report technical 1427 A05 | The ranking held only members with a success | none | fixed: in #568 |
| 13 | validation | The pseudo error said 24 letters after the limit became 16 | preview, 17:16 | The sentence carried its own copy of the bound | the password sentence beside it | fixed: in #568, both read the bounds |
| 14 | implementation | A token test failed once at 3599 for 3600 | `fix-round` 15:18 | The test asked for the lifetime to the second, across a real clock | `apps/pragma/api/src/oauth/oauth.controller.test.ts` held the same literal | fixed: in #568. Pragma keeps its literal, because a test-only change there owes a spec and a review of its own, and its test has not been seen to fail |
| 15 | implementation | The feed kept the initial after a portrait change | `fix-round` 15:18 | The mutation refreshed the account and not the feed | none found | fixed: in #568 |
| 16 | implementation | The hero's alt text named the app and the image did not show it | `fix-round` 15:18, report technical 1427 A38 | The check reads the text, no check sees a picture | none | fixed: in #568. The table now says the text only is gated |
| 17 | implementation | The seed command printed by `dev:db` answered 400 | `site-tasks` 14:13 | It posted no body | none | fixed: in #568 |
| 18 | implementation | `list_tasks` passed its budget in the test and not on the seeded month | `api-days-seed` 13:55 | The test had 8 tasks and the seed 12 | none | fixed: in #568 |
| 19 | implementation | The brief's path was an empty folder when an agent started | `site-foundation` 13:54 | The brief was written after the agent was sent | none | no-op: seen once, and the agent waited for the file |
| 20 | implementation | A module only its coverage test calls was refused in the new app | `implementation-10` 09:34 | The exemption named pragma's exact path | none | fixed: #568, the pattern covers every app |
| 21 | implementation | Domain modules of an early slice had no caller | `implementation-02` 00:54 | A slice of rules lands before its callers | the slicing of the plan | no-op: the plan moved the callers, and knip and this check want that |
| 22 | implementation | The migrations test expects a file two slices before the first migration | `implementation-01` 00:48 | The plan placed the copied test too early | none | no-op: the slice moved it |
| 23 | implementation | The mockup hook refused every tool in slices 11 to 15 | `implementation-01` 00:48, hook 09:42 | The spec linked no mockup, because none had been chosen | rows 27 and 28 | no-op: the operator then rejected that direction, which is what the hook protects |
| 24 | implementation | Mutants survived beside a `vi.resetModules` test | `implementation-03` 01:03, `implementation-09` 09:23 | The modules were loaded twice | none | no-op: already in how-a-mutation-survivor-hides |
| 25 | implementation | A signed upload address carried the checksum of an empty body | `implementation-04` 08:33 | The S3 client adds a checksum by default | `apps/pragma/api/src/uploads/uploads.adapter.ts` keeps the default | no-op here: the new app turns it off, and pragma's uploads were not tried in this sweep |
| 26 | implementation | Smaller walls: a shared type refused `goalPoints`, `blueprint.sh show` in a loop passed 120 s, a term had two rule files, a stored patch no longer applied, two schema files missed the coverage gate | `implementation-03` to `implementation-07` | Each was local to its slice | none found | no-op: each was solved in its slice and none came back |
| 27 | conception | « L'implem est moche », then « ça fait un peu mal aux yeux » | operator, 10:26 and 10:47 | The first shell was coded before a direction was chosen | row 23 | no-op: the directions were then drawn first, and the fifth was picked |
| 28 | conception | « Montre aussi sur ordi » | operator, 13:22 | The specification standard asked for mockups at 375 px only | `specification/standard.md` | fixed: this pull request, 375 and 1280 px |
| 29 | conception | « C'est pas que du bricolage » | operator, 10:47 | The theme came from the example tasks | none | no-op: direction |
| 30 | whole task | Hooks refused npx, piped pushes, two briefs, three resets and a broad kill | 8 `hook:` lines | Typed from habit | PR #563 rows 40 to 42 | no-op: each refusal prints the exact call to send, and none was repeated at once |
| 31 | sweep | A session that shipped a spec was asked for `/route` once its branch restarted | `hook:agent-after-route` 23:49 | The hook looks for a skill call, and the sweep had read its skill as a file | none | no-op: calling the skill satisfies it |
| 32 | post-merge | The merge landed beside #567, tested together only on main | merge hook | main moved after the CI of the branch | none | no-op: the hook says it and main's CI runs the pair |
