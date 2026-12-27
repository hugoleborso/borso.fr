# Vocabulary — mois-des-darons

`mois-des-darons` runs one competition between friends, in January 2027. Members
propose responsible-adult tasks, admins vote what each is worth, and everyone
declares the ones they did, with or without a photo.

This file names the things the application talks about. Use these words in
identifiers, file names, commit messages and specs. The French name is what a
member reads on the screen. The English word is the one code uses. The names
come from [the spec](../../docs/features/mois-des-darons/competition/spec/spec.md).

The rules each term holds, and the tests that hold them, sit beside the code in
the `INVARIANTS.md` its `Invariants:` line names. The repository's own words are
in [`docs/VOCABULARY.md`](../../docs/VOCABULARY.md).

## Competition

The one month the application exists for, from 1 January to 1 February 2027,
Paris time. It has three phases: before, running and over. The French screen
calls the frozen result « Palmarès ».

Lives in: `domain/`

Invariants: `domain/INVARIANTS.md`

- Code: `CompetitionPhase`, `selectPhase`

## Member

A person with an account, known to the others by a pseudo. The account belongs
to the sign-in library; the member is what the application adds to it: a photo,
a goal and the admin right.

Lives in: `api/src/members/`

Invariants: `api/src/accounts/INVARIANTS.md`

- Code: `MemberView`, `authUserTable`

Often confused with **admin**, a member who may also vote and refuse.

## Pseudo

The name a member picks at sign-up and signs in with. The screen shows it as it
was typed. Its key, in lower case, is what must be unique.

Lives in: `domain/`

Invariants: `api/src/accounts/INVARIANTS.md`

- Code: `normalizePseudo`, `buildPseudoKey`

## Attempt budget

How many times one client address may try to sign in, or to sign up, in a
window of time.

Lives in: `api/src/accounts/`

Invariants: `api/src/accounts/INVARIANTS.md`

- Code: `AttemptBudget`, `isOverBudget`

## Admin

A member who sets the value of a task by voting, refuses a success and names
other admins.

Lives in: `api/src/members/`

Invariants: `api/src/members/INVARIANTS.md`

- Code: `requireAdmin`, `isAdmin`, `changeAdminRight`

## New password

A password an admin gives a member who lost theirs. The application draws it and
shows it once.

Lives in: `api/src/members/`

Invariants: `api/src/members/INVARIANTS.md`

- Code: `givePassword`, `buildTemporaryPassword`

## First admin

The admin whose pseudo the deployment names, before any admin can name one in
the application.

Lives in: `api/src/members/`

Invariants: `api/src/members/INVARIANTS.md`

- Code: `findFirstAdminKey`, `FIRST_ADMIN_PARAMETER`, `FIRST_ADMIN_PSEUDO`

## Goal

The number of points a member aims for in the month. « Objectif » on screen.

Lives in: `api/src/me/`

Invariants: `api/src/me/INVARIANTS.md`

- Code: `goalPoints`

## Task

Something a responsible adult does, proposed by a member, with a title and a
limit. « Tâche » on screen. It is being voted on, adopted with a number of
points, or discarded.

Lives in: `api/src/tasks/`

Invariants: `domain/INVARIANTS.md`

- Code: `TaskView`, `TaskStatus`, `decideTaskStatus`

Often confused with **success**, one member having done the task once.

## Similar task

A task whose title shares most of its words with the one being proposed, or holds
them all. The screen shows it before the proposal is sent. « Elle existe peut-être déjà » introduces it.

Lives in: `site/src/lib/`

Invariants: `site/src/lib/INVARIANTS.md`

- Code: `selectSimilarTasks`, `SimilarTasksQuestion`

## Limit

How often one member may score a task: once, once a day, once a week, or as
often as they like.

Lives in: `domain/`

Invariants: `domain/INVARIANTS.md`

- Code: `TaskLimit`, `selectPeriodKey`, `isLimitReached`

## Vote

One admin's answer to a proposed task: a number of points, or a refusal of the
task. While the vote is open, only its author reads it.

Lives in: `api/src/tasks/`

Invariants: `api/src/tasks/INVARIANTS.md`

- Code: `Vote`, `RevealedVote`, `castVote`

Often confused with **refusal of a success**, which one admin decides alone
after the fact.

## Deletion of a task

The author taking back a task they proposed, while its vote is open. The task
and its votes are gone for everyone.

Lives in: `api/src/tasks/`

Invariants: `api/src/tasks/INVARIANTS.md`

- Code: `deleteTask`, `assertTaskCanBeDeleted`

Often confused with a **discarded** task, which the admins refused and which
stays under « Écartées ».

## Success

A member's declaration that they did a task, worth the task's points. « C'est
fait » is the action that makes one, and « Fil » the list of them. It counts
until an admin refuses it, with a reason.

Lives in: `api/src/successes/`

Invariants: `api/src/successes/INVARIANTS.md`

- Code: `SuccessView`, `declareSuccess`, `refuseSuccess`

## Proof

The optional photo of a success. Its author may keep it to the admins.

Lives in: `api/src/successes/`

Invariants: `api/src/successes/INVARIANTS.md`

- Code: `ProofAccess`, `isProofAdminsOnly`, `selectProofAccess`

Often confused with **portrait**, the photo of a member.

## Ranking

The members with at least one valid success, by their points, each beside their
own goal. « Classement » on screen. Ranking, race, calendar and records together
are the standings, computed at each read.

Lives in: `api/src/standings/`

Invariants: `api/src/standings/INVARIANTS.md`

- Code: `Standings`, `RankedMember`, `rankMembers`

## Waiting member

A member who picked a goal and has no valid success, so neither rank nor points.
Their goal shows on the countdown before January, then under the ranking.

Lives in: `api/src/standings/`

Invariants: `api/src/standings/INVARIANTS.md`

- Code: `WaitingMember`, `listWaitingMembers`

## Race

The points each ranked member had at the end of each day of the month.
« Course » on screen.

Lives in: `api/src/standings/`

Invariants: `api/src/standings/INVARIANTS.md`

- Code: `Race`, `RaceLine`, `traceRace`

## Calendar

The points the whole group scored on each day of January already begun, and who
scored what that day. « Jours » on screen.

Lives in: `api/src/standings/`

Invariants: `api/src/standings/INVARIANTS.md`

- Code: `ScoredDay`, `buildCalendar`

Often confused with the **race**, which adds up each member's points day after
day.

## Record

A best of the month held by one task or one member, such as the most done task
or the longest streak of days. « Records » on screen.

Lives in: `api/src/standings/`

Invariants: `api/src/standings/INVARIANTS.md`

- Code: `StandingsRecord`, `selectRecords`

## Board

A page of charts, numbers, lights and texts a member composes about the month.
« Tableau » on screen. Its draft, « Ma version », belongs to its author alone.

Lives in: `api/src/boards/`

Invariants: `api/src/boards/INVARIANTS.md`

- Code: `BoardContent`, `BoardView`, `createBoard`

## Version of a board

A frozen copy of a board its author proposed. It waits, « En attente », until an
admin accepts or refuses it. The accepted one is the published one, « Publié »,
and a later copy replaces it.

Lives in: `api/src/boards/`

Invariants: `api/src/boards/INVARIANTS.md`

- Code: `boardVersionTable`, `VersionOutcome`, `proposeBoard`, `decideVersion`

Often confused with the **draft**, which changes at each save.

## Component

One piece of a board: a text, a number, a light, shares, bars, a line, bubbles,
a heat map or 3D bars. It takes one, two or four of the 8 cells of a board.

Lives in: `domain/`

Invariants: `domain/INVARIANTS.md`

- Code: `BoardComponent`, `isBoardComponentAllowed`, `countCells`

## Wishes

Every setting an author gave a component while composing, those its present kind
cannot show included. They are settled into a component the rules allow, so
trying another kind loses nothing.

Lives in: `site/src/components/organisms/`

- Code: `ComponentWishes`, `settleComponent`, `BoardDraft`

## Dimension

What a component groups, filters or slides successes by, such as the day, the
member or the task.

Lives in: `domain/`

Invariants: `domain/INVARIANTS.md`

- Code: `Dimension`, `BoardFilter`

Often confused with a **measure**, the number computed for each group.

## Measure

What a component counts over a group of successes, such as the points or the
distinct members.

Lives in: `site/src/lib/board-data/`

Invariants: `site/src/lib/board-data/INVARIANTS.md`

- Code: `Measure`, `computeMeasure`, `readFigure`

## Series

The values of one colour of a chart, one per category of its axis. Its colour
belongs to one value of a dimension, or to « Autres », the values past the 7
largest.

Lives in: `site/src/lib/board-data/`

Invariants: `site/src/lib/board-data/INVARIANTS.md`

- Code: `BoardSeries`, `ValueGroup`, `composeSeriesFrame`, `readSeries`

Often confused with a **share**, `BoardShare`, one part of a whole and a single
number.

## Crossing

What each pair of two dimensions counts, such as the points of each member on each
day of the week. A heat map and 3D bars draw the same one. A pair its slider has not
reached has no value, which is not 0.

Lives in: `site/src/lib/board-data/`

Invariants: `site/src/lib/board-data/INVARIANTS.md`

- Code: `CrossingFrame`, `composeCrossingFrame`, `readCrossing`

## Bubble

One value of a dimension, such as a member, placed by two measures and sized by a
third.

Lives in: `site/src/lib/board-data/`

Invariants: `site/src/lib/board-data/INVARIANTS.md`

- Code: `composeBubblesFrame`, `readBubbles`

## Values

The numbers a component draws, as a table under or beside it once it is enlarged.
A row with a colour or a crossing opens on its own values when it is touched.

Lives in: `site/src/lib/board-data/`

Invariants: `site/src/lib/board-data/INVARIANTS.md`

- Code: `prepareValues`, `ReadValues`, `ValuesTable`

## Slider

The control under a component that walks through one dimension, by hand or by playing.
Each stop is a **position**. It shows everything up to the position, or the position
alone.

Lives in: `site/src/lib/board-data/`

Invariants: `site/src/lib/board-data/INVARIANTS.md`

- Code: `BoardSlider`, `SliderCourse`, `composeSliderCourse`, `useSliderPlay`

## Fact

One valid success as a board reads it: its points and its value in each
dimension.

Lives in: `site/src/lib/board-data/`

Invariants: `site/src/lib/board-data/INVARIANTS.md`

- Code: `BoardFact`, `BoardData`, `buildBoardData`

Often confused with a **success**, which may be refused and names its photo and
its author.

## Photo

A JPEG a member uploads, as a proof or as a portrait. The browser sends it
straight to the store and reads it back at an address that lasts five minutes.

Lives in: `api/src/photos/`

Invariants: `api/src/photos/INVARIANTS.md`

- Code: `PhotoStore`, `PhotoPurpose`, `photoVersion`

## Portrait

The photo a member shows beside their pseudo. Every member sees it.

Lives in: `api/src/photos/`

Invariants: `api/src/photos/INVARIANTS.md`

- Code: `getPortraitKey`, `buildPortraitsRouter`

## Refusal

The application's named answer to a request its rules do not allow, such as a
declaration after the end. One closed list of codes, each with its status.

Lives in: `api/src/helpers/errors/`

- Code: `CompetitionRefusalError`, `CompetitionRefusalCode`

## Admin alert

The push each admin gets when a member proposes a task. It opens the vote.

Lives in: `api/src/notifications/`

Invariants: `api/src/notifications/INVARIANTS.md`

- Code: `TaskAlert`, `alertAdmins`

## Push subscription

One device of an admin where alerts are on. The browser gives its address and
its keys.

Lives in: `api/src/notifications/`

Invariants: `api/src/notifications/INVARIANTS.md`

- Code: `pushSubscriptionTable`, `subscribeDevice`

## VAPID key pair

The keys a stage signs its pushes with.

Lives in: `api/src/notifications/`

Invariants: `api/src/notifications/INVARIANTS.md`

- Code: `vapidKeyPairTable`, `readVapidPublicKey`

## Assistant

A program, such as Claude, that acts for the member who connected it.

Lives in: `api/src/oauth/`

Invariants: `api/src/oauth/INVARIANTS.md`

- Code: `registerAssistant`, `findAssistantName`

## Assistant grant

One member's permission for one assistant to act as them. It ends when
the member disconnects the assistant, when an admin gives them a new password,
after 90 days in which the assistant never renewed its access, and when a
refresh token comes back more than two seconds after its renewal.

Lives in: `api/src/oauth/`

Invariants: `api/src/oauth/INVARIANTS.md`

- Code: `AssistantGrantView`, `listAssistantGrants`, `disconnectAssistant`

Often confused with a **session**, the cookie of a browser. Signing out ends the
session and leaves the grants.

## Tool

One operation an assistant can call, for one route of the API and through the
same service. A task is named to it by its identifier or its exact title, case
and accents ignored.

Lives in: `api/src/mcp/`

Invariants: `api/src/mcp/INVARIANTS.md`

- Code: `ToolDefinition`, `ASSISTANT_TOOLS`, `TOOL_EXCLUSIONS`

Often confused with a **route**, which a browser calls with a cookie. A tool is
called with the token of an assistant grant.

## Test clock

The instant one browser asks the API to live at, so a tester sees January in
December. It keeps running. It exists only where the test routes do.

Lives in: `api/src/helpers/clock/`

Invariants: `api/src/helpers/clock/INVARIANTS.md`

- Code: `selectRequestNow`, `CLOCK_COOKIE_NAME`

## Seeded month

The invented members, tasks and successes a tester loads around one instant, so
every screen has something to show. Loading it erases what the stage held. It
exists only where the test routes do.

Lives in: `api/src/__test/`

- Code: `SeedMonth`, `planSeedMonth`, `seedMonth`

## Words we do not use

- **user** or **player**. Say member.
- **challenge**. Say competition for the month and task for one thing to do.
- **score** for a task. Say points.
- **validation**. A success counts at once, and an admin only refuses.

## Place

What the address of the page names: a screen, and what is open in it. A link to
a place opens it, and the back button returns to the one before.

Lives in: `site/src/lib/`

Invariants: `site/src/lib/INVARIANTS.md`

- Code: `Place`, `parsePlace`, `usePlace`

## Starburst

The spiked dark badge that carries one number to remember: the goal of a member,
or the month on the entrance.

Lives in: `site/src/components/atoms/`

- Code: `Starburst`, `GoalStarburst`
