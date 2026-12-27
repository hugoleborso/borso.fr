# A group of friends scores its January 2027 "mois des darons"

> The operator answered the product questions in a written brief on 2026-12-22 and settled seven more points and asked for an MCP server on 2026-12-23, relayed by the session that briefed this one. He delegated every other open point with one instruction: take the simplest reversible choice and list it in the pull request. He has not read this text. Rows marked **delegated** are choices made in his place.

## Perspectives confronted

- [x] **Client / business** — brief of 2026-12-22: one competition, January 2027 only, then a frozen honours board. No editions, no other monthly challenge.
- [x] **Product** — brief of 2026-12-22: open sign-up, admins alone set points by voting within one day, limits per task, successes valid until an admin refuses them. Answers of 2026-12-23: personal goals, hidden votes, a push to the admins, a reason with every refusal.
- [x] **Tech-lead** — brief of 2026-12-22: no paid service, an authentication already in the repository, no new secret if possible, first admin configured outside the public repository.
- [x] **Developer** — brief of 2026-12-22: proof privacy is enforced by the API down to the image. The rest is delegated.
- [x] **Designer** — brief of 2026-12-22: 375 px first, a screen fits without scrolling except a list of like items, detail behind toggles or a tap, and it has to be beautiful. On 2026-12-23 the operator chose direction E of the [mockup](https://claude.ai/artifact/Mm9C11KNzocSEjTxyi3BYm), asked for a calendar of the points scored each day, and asked to see the desktop layout.

## Why

Seven friends give themselves one challenge a month. In January 2027 every responsible-adult action (paperwork, health, money, home) earns points. Without the app, somebody keeps a spreadsheet and argues over what a dentist appointment is worth.

- **Output metric:** the group still declares successes in the last week of January.
- **Input metrics:** a visitor signs up, picks a goal and proposes a task; an admin is alerted and votes; a member declares a success with a photo from a phone; the leaderboard shows it at the next read.
- **Field observation:** the operator's message to his friends, which describes a points goal for each and a healthy, productive competition. Examples he gave: going to bed early, groceries, the dentist, managing money.

## Result

A French single-page app at `mois-des-darons.borso.fr`, installable on a phone as a PWA. Anyone with the link can create an account. Nothing but the sign-in screen is readable without one. Audience: the friends, on their phones.

### Visual direction, the softened flyer

[Mockup, page "E, retenue"](https://claude.ai/artifact/Mm9C11KNzocSEjTxyi3BYm), phone and desktop. A supermarket flyer in calm colours: pale butter ground, brick red, aubergine ink, off-white rows. The signature is the huge condensed number and the starburst holding the goal. Titles and numbers use Anton, everything else uses Archivo. Neither font is in the repository yet, so [ADR-2026-12-23T1340](../../../../adr/2026-12-23T1340-mois-des-darons-is-set-in-anton-and-archivo.md) records the choice. Icons come from `lucide-react` and cover health, errands, money and sleep, never only tools. No pure yellow, red or black: the operator found the first flyer hard on the eyes.

On a desktop the bottom bar becomes a top bar, the ranking sits beside the calendar, and the three task lists sit side by side.

### What the user sees / does

One page. The current screen is held in the query string (`/?ecran=taches`), so a preview needs no change to the shared routing function. A bottom bar has four places and one raised action in the middle.

| Screen | What it holds |
| --- | --- |
| **Entrée** (signed out) | Pseudo, password, one toggle between "Créer mon compte" and "Se connecter". Nothing else is asked there. |
| **Classement** | Before 1 January: days left, how many tasks are ready, and the members with their goals. During: my points against my goal, then a toggle `Classement` / `Jours` / `Course` / `Records`. `Jours` is the January calendar: each day shows the points the whole group scored, darker when higher, and a tap on a day names who scored how many points, and on a desktop for which task. Each ranked member shows their points against their own goal, and the members without a success follow, unranked, with their goal. After: "Palmarès", the same content with every action gone. |
| **Tâches** | A toggle `À faire` / `Au vote` / `Écartées`. A row shows title, limit and its points, or a check once the member has used up the limit. A tap opens the detail, which names each vote once the vote is closed. A `+` proposes a task. |
| **C'est fait** (raised action) | Pick a task, optionally add a photo, optionally tick "admins seulement", which appears with a photo, confirm. The points won show in large, with the way to the feed. A task whose limit is reached is shown as done and cannot be picked. |
| **Fil** | Successes, newest first: who, what, points, when, photo. A tap opens the photo large. On a desktop the feed is a grid and enlarges the newest photo. An admin can refuse there, with a reason. The author of a refused success reads the reason and has a button to declare it again. |
| **Moi** | Photo (camera or files), pseudo, points, goal (set or changed here until 1 January), sign out. For admins, the switch for alerts on this phone, and a toggle to `Équipe`: name or remove an admin, give a member a new password. |
| **Assistant** (inside Moi, one tap) | The address to paste in Claude, with a copy button, and the assistants already connected, each with a button to disconnect it. |
| **Autoriser** | The consent page an assistant opens: who asks, for which account, allow or refuse. A signed-out visitor signs in first and comes back to it. |
| **Invite** | On an iPhone, outside the installed app, a dismissible invitation to add the app to the home screen, showing the share icon and the entry to pick. An admin who turns alerts on there gets the same invitation, since iOS sends push only to an installed app. |

## Use cases / edge cases

```mermaid
stateDiagram-v2
  [*] --> voting: proposed
  voting --> discarded: 2nd refusal, at once
  voting --> discarded: the vote closes, no points left
  voting --> adopted: the vote closes, one points vote or more, under 2 refusals
  adopted --> adopted: value = mean of the points votes, rounded
```

### Happy path

1. A visitor chooses a pseudo and a password, and is signed in. The app then invites them to pick their points goal, now or later. Everyone can see each member's goal. Its owner can change it until 1 January 2027 00:00 Paris time, when it locks.
2. They add a profile photo, taken with the camera or picked from their files.
3. They propose a task: title, optional detail, limit (once, once a day, once a week, unlimited). It appears under `Au vote`, with the time left once an admin gave points. Every admin who turned alerts on receives a push, which opens the vote.
4. An admin votes a number of points from 1 to 100, or refuses. They can change their vote while the vote is open. Until it closes, amounts and refusals are hidden from everyone, API answers included. An admin sees only their own vote.
5. On 1 January, or 24 hours after the first points when they come later ([why](../../vote-start/spec/spec.md)), the task moves to `À faire` with its points, or to `Écartées`. Everyone then sees who voted what.
6. From 1 January 2027 00:00 Paris time a member declares a success, with a photo or without. It counts at once.
7. The feed shows it. The leaderboard and the records include it.
8. One admin refuses a success and must give a reason. Its points leave the leaderboard at once and the feed marks it "Refusée". The author reads the reason and can declare again with a better proof.
9. A member connects Claude to the app with their own account, dictates task ideas, and Claude proposes each one. They appear under `Au vote` as proposed by that member, and the admins are alerted as for any proposal.
10. From 1 February 2027 00:00 Paris time every screen is read-only and the ranking is final.

### Edge cases

- One refusal and at least one points vote: adopted, the refusal does not enter the mean. One refusal alone, or no vote: the vote stays open ([why](../../vote-start/spec/spec.md)).
- A second refusal closes the vote before 24 h, so it also reveals the votes at once.
- An admin alone to vote sets the value. An admin's vote on their own proposal counts like any other.
- A member with no goal is ranked without one. From 1 January on, a member who never picked a goal can still pick it once, and it is locked at once.
- Two declarations of a once-only task sent at the same instant: one is written, the other is answered "already done".
- A day and a week are Paris calendar ones, the week starting on Monday. A success counts for the day it is declared.
- A refused success does not use up its limit, so the member can declare again. The new declaration counts for the day it is made.
- The reason of a refusal is sent to its author and to the admins only. Others see "Refusée".
- An admin alert reaches only devices whose owner is an admin when the task is proposed. Signing out removes the device. A push that fails never fails the proposal, and a device its push service calls expired is forgotten.
- An admin changes a limit: past successes stay, the new limit applies to the next declaration and counts the valid ones already there.
- Members with equal points share a rank.
- An admins-only proof: its author and the admins see the photo. Everyone else sees that a private proof exists, and the API answers 403 for the image.
- A member who loses admin rights loses access to private proofs at the next request.
- Photos are re-encoded in the browser to JPEG, at most 1,600 px on the long side, which also removes the location a phone writes in them.
- The feed, the tasks and the ranking have an empty state that offers the next action.

### Assistants (MCP)

The server is at `/mcp`. An assistant acts as the member who allowed it, through the same services as the screens, so every rule above holds with no second copy.

| Tool | Does |
| --- | --- |
| `get_me`, `set_goal` | the member, their points and goal, the phase of the competition |
| `list_tasks`, `propose_task` | tasks by status, with votes only once closed; a new proposal |
| `vote_on_task`, `refuse_task`, `set_task_limit` | admins only |
| `list_successes`, `declare_success` | the feed; a success without a photo |
| `refuse_success` | admins only, with a reason |
| `get_standings` | ranking, members waiting with a goal and no success, race and records |

- An open vote gives no amount, refusal, count or voter, except the caller's own vote.
- A proof appears only as its access state. No tool returns an image or its address.
- A member calling an admin tool is refused. A member who loses admin rights loses these tools' effect at the next call.
- Disconnecting an assistant, or receiving a new password from an admin, ends its access at the next call.
- A coverage test fails when an API route has neither a tool nor a written reason to have none.

### Error cases

- Pseudo already taken, whatever its case. Wrong pseudo or password, with one answer for both. Too many attempts from one address.
- Proposing, voting, declaring, refusing or changing a setting after the end: refused, "le mois est terminé". Declaring before the start: refused.
- Changing a goal from 1 January on: refused. A refusal with an empty reason: refused.
- Notifications blocked on the phone: the switch stays off and says so.
- Voting on a closed vote: refused. A non-admin calling an admin route: 403.
- A photo that cannot be read, or an upload that fails: the form keeps its content and offers to try again. The success is not declared.
- A success naming a photo uploaded by somebody else: refused, otherwise a member could read a private proof by attaching it to their own success.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Editions | One month / several | One, January 2027, then frozen (operator, 2026-12-22) |
| Limits | Per task / none | Once, daily, weekly, unlimited. The proposer picks, an admin corrects. Full points each time (operator, 2026-12-22) |
| Who sees a proof | Everyone / admins / choice | Every member, with an "admins seulement" box, enforced by the API (operator, 2026-12-22) |
| Admins at the start | One / several | The operator alone, configured outside the repository. An admin then names the next ones in the app (operator, 2026-12-23) |
| Points goal | Personal / shared | Each member picks theirs. Visible to all, locked on 1 January 2027 Paris time (operator, 2026-12-23) |
| When the goal is asked | At sign-up / after | After sign-up, never on the sign-up form (operator, 2026-12-23, replacing his earlier answer) |
| Name | Mois du daron / Mois des darons | « Mois des darons » (operator, 2026-12-23). The app folder, the address and the parameter follow: `mois-des-darons` |
| Admin voting on their own proposal | Allow / forbid | Allowed, and it counts like the others. Alone to vote, they set the value (operator, 2026-12-23) |
| Alerting admins | Nothing / push | A push to every admin at each proposal, an installable PWA and an invitation to install it on iPhone (operator, 2026-12-23) |
| Votes while open | Visible / hidden | Amounts and refusals hidden, API included, then revealed to all with who voted what (operator, 2026-12-23) |
| Vote scale | — | 1 to 100 points (operator, 2026-12-23) |
| Refusing a success | One admin / several | One is enough, with a mandatory reason. The points leave at once, the author sees the reason and can declare again, and the limit is not used up (operator, 2026-12-23) |
| How a vote closes | Scheduled job / derived at read | Derived from the votes, the instant of the first points and the clock, so nothing runs on a schedule (delegated, 2026-12-23) |
| One refusal among points votes | Adopt / discard | Adopt on the mean of the points votes (delegated, 2026-12-23) |
| All admins voted before 24 h | Close early / wait | Wait, so a vote can still change (delegated, 2026-12-23) |
| MCP server | None / as in pragma | One, in the same pull request (operator, 2026-12-23). Each member connects with their own account and keeps their own rights (proposed by the session that relayed the request, 2026-12-23) |
| What an assistant cannot do | — | Name admins, reset passwords, change photos, manage push. These are credentials, rights or a device (delegated, 2026-12-23) |
| A success with a photo from an assistant | Upload tool / app only | App only (delegated, 2026-12-23) |
| How many voted, while open | Show / hide | Hide, only one's own vote is shown (delegated, 2026-12-23) |
| Who reads a refusal's reason | All / author and admins | Author and admins (delegated, 2026-12-23) |
| No goal on 1 January | None for good / one pick | One pick, then locked at once (delegated, 2026-12-23) |
| Rounding | Decimals / whole | The mean is rounded to the nearest whole, half up (delegated, 2026-12-23) |
| Goal bounds | — | A whole number from 1 to 9,999 (delegated, 2026-12-23) |
| Removing an admin | — | Any admin can remove another, never themselves, never the first admin (delegated, 2026-12-23) |
| First admin | Secret code / GitHub variable / SSM parameter | An SSM parameter holding the pseudo of an account that already exists, read at run time: no secret, no deploy, no name in public logs (delegated, 2026-12-23) |
| Sign-in | Google / passkey / pseudo and password | Pseudo and password through the shared Better Auth factory: no new secret, no console (delegated, 2026-12-23) |
| Lost password | Nothing / e-mail / an admin | An admin gives a new password, shown once, except for the first admin. No e-mail is collected (delegated, 2026-12-23) |
| Refusing a success after 31 January | Allow / freeze | Freeze, as "palmarès figé" says (delegated, 2026-12-23) |
| Who is ranked | Everyone / those with a success | Members with at least one valid success, since an account may exist only to propose (delegated, 2026-12-23) |
| Testing January in December | Wait / movable clock | Outside production, a test route sets a cookie that moves the clock of that browser. The route does not exist in production (delegated, 2026-12-23) |
| Photos on a developer machine | Preview only / local store | `main.dev.ts` serves a local folder that answers the same signed-URL calls, so the whole journey runs locally (delegated, 2026-12-23) |

**Records shown:** most done task; rarest task (fewest valid successes, at least one); best ratio (points divided by the number of distinct members who did it); and, added: longest streak of consecutive days, most varied member (distinct tasks), biggest day of one member. A tie names the first in alphabetical order and how many others share it.

**Out of scope:** comments and reactions, any push other than the admin alert at a proposal, e-mail, undoing a refusal, editing or deleting a task, deleting an account, other languages, other months.

## Architectural choices

One decision needs a new ADR, the two fonts of the visual direction, and they are the only dependencies new to the repository: [ADR-2026-12-23T1340](../../../../adr/2026-12-23T1340-mois-des-darons-is-set-in-anton-and-archivo.md). The feature adds no secret. The MCP server follows [ADR-2026-10-23T0227](../../../../adr/2026-10-23T0227-pragma-serves-mcp-from-its-api-lambda.md), stateless on the API Lambda, and its OAuth server is the Better Auth provider pragma uses. pragma and talos do not change. Push reuses `@borso/shared/notifications` as last-loop-lepin does, and each stage makes its own key pair on first use, so the operator has no key to create. Accounts follow [ADR-2026-12-19T1234](../../../../adr/2026-12-19T1234-better-auth-carries-every-app-account.md).

## Changes

### Types / domain model

```ts
type TaskLimit = 'once' | 'daily' | 'weekly' | 'unlimited';
type Vote = { kind: 'points'; points: number } | { kind: 'refusal' };
type TaskStatus =
  | { kind: 'voting'; closesAt: Date | null }
  | { kind: 'adopted'; points: number }
  | { kind: 'discarded'; reason: 'refused' | 'no-points-vote' };
type CompetitionPhase = 'before' | 'running' | 'over';
type RevealedVote = { adminId: string; vote: Vote };   // in an answer only once the vote is closed
type ProofAccess = 'none' | 'visible' | 'admins-only';

// domain/: decideTaskStatus(votes, firstPointsAt, now), selectPhase(now), selectPeriodKey(limit, now)
```

| Route | Body → answer |
| --- | --- |
| `POST /api/accounts/sign-up` | `{ pseudo, password }` → `{ member }` |
| `POST /api/accounts/sign-in`, `/sign-out` | `{ pseudo, password }` / none → `{ member }` |
| `GET /api/me` | → `{ member \| null, competition: { phase, now, startsAt, endsAt } }`, `member` carrying `goalPoints`, null until picked |
| `PUT /api/me/goal` | `{ goalPoints }` → `{ member }` |
| `PUT /api/me/photo` | `{ objectKey }` → `{ member }` |
| `POST /api/photos/sign` | `{ purpose: 'proof' \| 'portrait', contentLength }` → `{ uploadUrl, objectKey }` |
| `GET /api/members/:id/photo`, `GET /api/successes/:id/proof` | → 302 to a short-lived signed URL, `Cache-Control: private` |
| `GET /api/tasks`, `POST /api/tasks` | `{ title, detail?, limit }` → `{ task }` |
| `GET /api/notifications/public-key`, `PUT /api/notifications/subscription` (admin) | the browser's push subscription → 204 |
| `DELETE /api/notifications/subscription` (any member, for their own device) | `{ endpoint }` → 204. A member who is no longer an admin can still remove their phone |
| `PUT /api/tasks/:id/vote`, `PATCH /api/tasks/:id/limit` (admin) | `Vote` / `{ limit }` → `{ task }` |
| `GET /api/successes`, `POST /api/successes` | `{ taskId, proofKey?, isProofAdminsOnly }` → `{ success }` |
| `POST /api/successes/:id/refusal` (admin) | `{ reason }` → `{ success }` |
| `POST /mcp`, `/oauth/*`, `/.well-known/oauth-*` | as in pragma |
| `GET /api/assistant-grants`, `DELETE /api/assistant-grants/:id` | → the caller's connected assistants / 204 |
| `GET /api/standings` | → `{ ranking, waiting, race, days, records }`, `waiting` holding one `{ memberId, pseudo, photoVersion, goalPoints }` per member who picked a goal and has no valid success, sorted by pseudo, `days` holding one `{ dayKey, points, successes: [{ memberId, pseudo, taskTitle, points }] }` per January day already begun in Paris, zero days included |
| `GET /api/members`, `PUT /api/members/:id/admin`, `POST /api/members/:id/password` (admin) | none / `{ isAdmin }` / none |

First display of what a person enters: the limit shows "Une fois", the goal, the points of a vote and the reason of a refusal show an empty field, "admins seulement" is off.

### Database changes

```sql
-- Tables of the Better Auth factory, plus photo_key, is_admin and goal_points on auth_user, and:
CREATE TABLE task (id, title, detail, limit_kind, proposed_by, submitted_at);
CREATE TABLE task_vote (task_id, admin_id, kind, points, cast_at, PRIMARY KEY (task_id, admin_id));
CREATE TABLE success (id, task_id, member_id, declared_at, proof_key, is_proof_admins_only, refused_at, refused_by, refusal_reason);
CREATE TABLE member_task (task_id, member_id, touched_at, PRIMARY KEY (task_id, member_id));
CREATE TABLE push_subscription (endpoint PRIMARY KEY, member_id, p256dh, auth, created_at);
CREATE TABLE vapid_key_pair (id PRIMARY KEY, public_key, private_key);
-- The auth_oauth_* tables of the factory that the provider reads.
CREATE TABLE account_attempt (bucket_key PRIMARY KEY, count, window_started_at);
```

`member_task` exists to serialise declarations. Each one first writes its row, then counts the valid successes of the period, then inserts, in one transaction retried on a conflict abort. This holds under DSQL, and unlike a claim keyed by period it survives a change of limit.

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| task | own record | Tâches, `+` | "N'importe qui peut proposer des tâches", 2026-12-22 |
| task_vote | part of task | Tâches, detail of a task at the vote | "Seuls les admins fixent la valeur, en votant", 2026-12-22 |
| success | own record | C'est fait | "On déclare avoir réussi une tâche", with an optional photo, 2026-12-22 |
| member_task | part of success | no screen, written with a success | not asked, delegated by the brief of 2026-12-22 |
| push_subscription | part of the member, one per device | Moi, the alerts switch | "Chaque admin reçoit une notification push", 2026-12-23 |
| vapid_key_pair | own record, a single row | no screen, made on first use | not asked, follows the precedent he named on 2026-12-23 |
| account_attempt | part of the sign-in | no screen | not asked, delegated by the brief of 2026-12-22 |
| auth_user | library: better-auth | Entrée | library, 2026-12-23 |
| auth_session | library: better-auth | Entrée | library, 2026-12-23 |
| auth_account | library: better-auth | Entrée | library, 2026-12-23 |
| auth_verification | library: better-auth | no screen | library, 2026-12-23 |
| auth_passkey | library: better-auth | no screen | library, 2026-12-23 |
| auth_signing_secret | library: better-auth | no screen | library, 2026-12-23 |
| auth_oauth_client | library: better-auth | Autoriser | library, 2026-12-23 |
| auth_oauth_resource | library: better-auth | Autoriser | library, 2026-12-23 |
| auth_oauth_client_resource | library: better-auth | Autoriser | library, 2026-12-23 |
| auth_oauth_refresh_token | library: better-auth | Autoriser | library, 2026-12-23 |
| auth_oauth_access_token | library: better-auth | Autoriser | library, 2026-12-23 |
| auth_oauth_consent | library: better-auth | Autoriser | library, 2026-12-23 |
| auth_oauth_client_assertion | library: better-auth | Autoriser | library, 2026-12-23 |

### Files to change

```
apps/mois-des-darons/                          // NEW: site, api, cdk, domain, test, VOCABULARY.md
.github/path-filters.yml, commitlint.config.js, knip.json, docs/VOCABULARY.md   // UPDATE: the app's name
docs/operator-backlog/mois-des-darons-first-admin.md                              // NEW: the exact SSM command
```

`infra/shared` does not change. A private bucket per stage holds the photos, with no CDN in front of it. Outside production it is emptied and deleted with the stack.

### Test strategy

- **Unit tests** at 100% on `domain/` and every `.core.ts`: vote outcomes, rounding, phases at the Paris midnight on both edges, period keys, records, ranking ties.
- **Back-end tests on Postgres**: two simultaneous declarations of one limit, limit change, refusal then new declaration, every admin route called by a member, no amount, refusal or voter in any answer while a vote is open, the push sent to admins only and not to a former one, a goal change refused at the Paris midnight, the reason of a refusal hidden from strangers, private proof read by a stranger, by its author, by an admin and by a former admin, a proof key of somebody else, every write after the end, the test routes absent in production.
- **MCP tests** drive the whole flow from registration and consent to a tool call, then each tool as a member and as an admin, the hidden votes, the private proofs, a disconnected assistant and the coverage of routes.
- **`/visual-validation`** walks every numbered step and each edge and error case at 375 × 812 px, moving the clock through the test route. It checks that no screen but a list scrolls. It drives input metrics only, so a green run says nothing of the output metric. Headless Chromium has no push service, so the delivery of a push to a real phone stays unverified and the pull request says so.
- **`/technical-validation`** reviews the diff.
- **Seeds** use invented French pseudos and tasks, never a real person's data. The repository is public.

## Production strategy

### Analytics

- **Input metrics:** the events `task_proposed`, `vote_cast`, `success_declared` (with or without a proof), `success_refused` and `member_signed_up`, through the product events every app emits. No threshold is set: seven people are too few for one.
- **Output metric:** the operator reads the race chart in the last week of January.

### Zero-defect strategy

- Expected refusals are one named error type with a closed list of reasons, mapped to a status in one pure function, and are not reported. Everything else reaches Sentry as in the other apps.
- An unreadable first-admin parameter leaves the app running without a first admin and adds a field to the wide event. Meanwhile every new password an admin asks for is refused, because the application cannot tell whether it is the first admin's.
- **Manual smoke after deploy:** none required.
