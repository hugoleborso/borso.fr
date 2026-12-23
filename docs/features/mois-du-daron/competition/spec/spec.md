# A group of friends scores its January 2027 "mois du daron"

> The operator answered the product questions on 2026-12-22 in a written brief, then delegated every open point with one instruction: take the simplest reversible choice and list it in the pull request. He has not read this text. Rows marked **delegated** are choices made in his place.

## Perspectives confronted

- [x] **Client / business** — brief of 2026-12-22: one competition, January 2027 only, then a frozen honours board. No editions, no other monthly challenge.
- [x] **Product** — brief of 2026-12-22: open sign-up, admins alone set points by voting within one day, limits per task, successes valid until an admin refuses them.
- [x] **Tech-lead** — brief of 2026-12-22: no paid service, an authentication already in the repository, no new secret if possible, first admin configured outside the public repository.
- [x] **Developer** — brief of 2026-12-22: proof privacy is enforced by the API down to the image. The rest is delegated.
- [x] **Designer** — brief of 2026-12-22: 375 px first, a screen fits without scrolling except a list of like items, detail behind toggles or a tap, and it has to be beautiful. The direction is delegated, so no mockup was chosen by the operator.

## Why

Seven friends give themselves one challenge a month. In January 2027 every responsible-adult action (paperwork, health, money, home) earns points. Without the app, somebody keeps a spreadsheet and argues over what a dentist appointment is worth.

- **Output metric:** the group still declares successes in the last week of January.
- **Input metrics:** a visitor signs up and proposes a task; an admin votes; a member declares a success with a photo from a phone; the leaderboard shows it at the next read.
- **Field observation:** the operator's message to his friends, which describes a points goal for each and a healthy, productive competition. Examples he gave: going to bed early, groceries, the dentist, managing money.

## Result

A French single-page app at `mois-du-daron.borso.fr`, installable on a phone. Anyone with the link can create an account. Nothing but the sign-in screen is readable without one. Audience: the friends, on their phones.

### Visual direction, "l'atelier du daron"

The workshop wall of a tidy French father. The signature is the **embossed label-maker tape**: points, ranks and task values are printed in white raised capitals on a glossy coloured strip, slightly rotated, as if stuck by hand. The wall is a warm off-white pegboard with its regular holes. Colours: bottle green as the main colour, mustard as the accent, brick red for refusals, near-black ink. Tape uses JetBrains Mono bold in wide-tracked capitals, everything else uses Geist. Both fonts are already in the repository, so nothing new is installed. Icons come from `lucide-react`. The one flourish is a short stamp motion when a success is declared, absent under `prefers-reduced-motion`. No gradient hero, no glass, no emoji as an icon, no card inside a card.

### What the user sees / does

One page. The current screen is held in the query string (`/?ecran=taches`), so a preview needs no change to the shared routing function. A bottom bar has four places and one raised action in the middle.

| Screen | What it holds |
| --- | --- |
| **Entrée** (signed out) | Pseudo, password, one toggle between "Créer mon compte" and "Se connecter". |
| **Classement** | Before 1 January: days left and how many tasks are ready. During: my points against the goal, then a toggle `Classement` / `Course` / `Records`. After: "Palmarès", the same content with every action gone. |
| **Tâches** | A toggle `À faire` / `Au vote` / `Écartées`. A row shows title, limit and its points tape. A tap opens the detail. A `+` proposes a task. |
| **C'est fait** (raised action) | Pick a task, optionally add a photo, optionally tick "admins seulement", confirm. A task whose limit is reached is shown as done and cannot be picked. |
| **Fil** | Successes, newest first: who, what, points, when, photo. A tap opens the photo large. An admin can refuse there. |
| **Moi** | Photo (camera or files), pseudo, points, sign out. For admins, a toggle to `Équipe`: name or remove an admin, set the goal, give a member a new password. |

## Use cases / edge cases

```mermaid
stateDiagram-v2
  [*] --> voting: proposed
  voting --> discarded: 2nd refusal, at once
  voting --> discarded: 24 h, no points vote
  voting --> adopted: 24 h, one points vote or more, under 2 refusals
  adopted --> adopted: value = mean of the points votes, rounded
```

### Happy path

1. A visitor chooses a pseudo and a password and is signed in.
2. They add a profile photo, taken with the camera or picked from their files.
3. They propose a task: title, optional detail, limit (once, once a day, once a week, unlimited). It appears under `Au vote` with the time left.
4. An admin votes a number of points from 1 to 100, or refuses. They can change their vote while the vote is open. Everyone sees how many votes and refusals there are. Only admins see who voted what.
5. 24 hours after the proposal the task moves to `À faire` with its points, or to `Écartées`.
6. From 1 January 2027 00:00 Paris time a member declares a success, with a photo or without. It counts at once.
7. The feed shows it. The leaderboard and the records include it.
8. An admin refuses a success after a confirmation. Its points leave the leaderboard and the feed marks it "Refusée".
9. From 1 February 2027 00:00 Paris time every screen is read-only and the ranking is final.

### Edge cases

- One refusal and at least one points vote: adopted, the refusal does not enter the mean. One refusal alone: discarded. No vote: discarded.
- Two declarations of a once-only task sent at the same instant: one is written, the other is answered "already done".
- A day and a week are Paris calendar ones, the week starting on Monday. A success counts for the day it is declared.
- A refused success frees its limit, so the member can declare again.
- An admin changes a limit: past successes stay, the new limit applies to the next declaration and counts the valid ones already there.
- Members with equal points share a rank.
- An admins-only proof: its author and the admins see the photo. Everyone else sees that a private proof exists, and the API answers 403 for the image.
- A member who loses admin rights loses access to private proofs at the next request.
- Photos are re-encoded in the browser to JPEG, at most 1,600 px on the long side, which also removes the location a phone writes in them.
- The feed, the tasks and the ranking have an empty state that offers the next action.

### Error cases

- Pseudo already taken, whatever its case. Wrong pseudo or password, with one answer for both. Too many attempts from one address.
- Proposing, voting, declaring, refusing or changing a setting after the end: refused, "le mois est terminé". Declaring before the start: refused.
- Voting on a closed vote: refused. A non-admin calling an admin route: 403.
- A photo that cannot be read, or an upload that fails: the form keeps its content and offers to try again. The success is not declared.
- A success naming a photo uploaded by somebody else: refused, otherwise a member could read a private proof by attaching it to their own success.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Editions | One month / several | One, January 2027, then frozen (operator, 2026-12-22) |
| Limits | Per task / none | Once, daily, weekly, unlimited. The proposer picks, an admin corrects. Full points each time (operator, 2026-12-22) |
| Who sees a proof | Everyone / admins / choice | Every member, with an "admins seulement" box, enforced by the API (operator, 2026-12-22) |
| How a vote closes | Scheduled job / derived at read | Derived from the votes, the submission time and the clock, so nothing runs on a schedule (delegated, 2026-12-23) |
| One refusal among points votes | Adopt / discard | Adopt on the mean of the points votes (delegated, 2026-12-23) |
| All admins voted before 24 h | Close early / wait | Wait, so a vote can still change (delegated, 2026-12-23) |
| Admin voting on their own proposal | Allow / forbid | Allow. With few admins, forbidding would discard proposals for want of votes (delegated, 2026-12-23) |
| Rounding and scale | Decimals / whole | Votes from 1 to 100, the mean rounded to the nearest whole, half up (delegated, 2026-12-23) |
| Points goal | Personal / shared | One goal for everybody, set by an admin. No gauge until it is set (delegated, 2026-12-23) |
| Next admins | Parameter / in the app | Any admin names or removes another, never themselves, never the first admin (delegated, 2026-12-23) |
| First admin | Secret code / GitHub variable / SSM parameter | An SSM parameter holding the pseudo of an account that already exists, read at run time: no secret, no deploy, no name in public logs (delegated, 2026-12-23) |
| Sign-in | Google / passkey / pseudo and password | Pseudo and password through the shared Better Auth factory: no new secret, no console (delegated, 2026-12-23) |
| Lost password | Nothing / e-mail / an admin | An admin gives a new password, shown once, except for the first admin. No e-mail is collected (delegated, 2026-12-23) |
| Refusing a success after 31 January | Allow / freeze | Freeze, as "palmarès figé" says (delegated, 2026-12-23) |
| Who is ranked | Everyone / those with a success | Members with at least one valid success, since an account may exist only to propose (delegated, 2026-12-23) |
| Testing January in December | Wait / movable clock | Outside production, a test route sets a cookie that moves the clock of that browser. The route does not exist in production (delegated, 2026-12-23) |
| Photos on a developer machine | Preview only / local store | `main.dev.ts` serves a local folder that answers the same signed-URL calls, so the whole journey runs locally (delegated, 2026-12-23) |

**Records shown:** most done task; rarest task (fewest valid successes, at least one); best ratio (points divided by the number of distinct members who did it); and, added: longest streak of consecutive days, most varied member (distinct tasks), biggest day of one member. A tie names the first in alphabetical order and how many others share it.

**Out of scope:** comments and reactions, push notifications, e-mail, undoing a refusal, editing or deleting a task, deleting an account, other languages, other months.

## Architectural choices

No decision of this feature needs an ADR. It adds no dependency new to the repository and no secret. Accounts follow [ADR-2026-12-19T1234](../../../../adr/2026-12-19T1234-better-auth-carries-every-app-account.md).

## Changes

### Types / domain model

```ts
type TaskLimit = 'once' | 'daily' | 'weekly' | 'unlimited';
type Vote = { kind: 'points'; points: number } | { kind: 'refusal' };
type TaskStatus =
  | { kind: 'voting'; closesAt: Date }
  | { kind: 'adopted'; points: number }
  | { kind: 'discarded'; reason: 'refused' | 'no-points-vote' };
type CompetitionPhase = 'before' | 'running' | 'over';
type ProofAccess = 'none' | 'visible' | 'admins-only';

// domain/: decideTaskStatus(votes, submittedAt, now), selectPhase(now), selectPeriodKey(limit, now)
```

| Route | Body → answer |
| --- | --- |
| `POST /api/accounts/sign-up`, `/sign-in`, `/sign-out` | `{ pseudo, password }` → `{ member }` |
| `GET /api/me` | → `{ member \| null, competition: { phase, now, startsAt, endsAt, goalPoints \| null } }` |
| `PUT /api/me/photo` | `{ objectKey }` → `{ member }` |
| `POST /api/photos/sign` | `{ purpose: 'proof' \| 'portrait', contentLength }` → `{ uploadUrl, objectKey }` |
| `GET /api/members/:id/photo`, `GET /api/successes/:id/proof` | → 302 to a short-lived signed URL, `Cache-Control: private` |
| `GET /api/tasks`, `POST /api/tasks` | `{ title, detail?, limit }` → `{ task }` |
| `PUT /api/tasks/:id/vote`, `PATCH /api/tasks/:id/limit` (admin) | `Vote` / `{ limit }` → `{ task }` |
| `GET /api/successes`, `POST /api/successes` | `{ taskId, proofKey?, isProofAdminsOnly }` → `{ success }` |
| `POST /api/successes/:id/refusal` (admin) | → `{ success }` |
| `GET /api/standings` | → `{ ranking, race, records }` |
| `GET /api/members`, `PUT /api/members/:id/admin`, `POST /api/members/:id/password`, `PUT /api/goal` (admin) | `{ isAdmin }` / none / `{ points }` |

First display of what a person enters: the limit shows "Une seule fois", points show an empty field, "admins seulement" is off.

### Database changes

```sql
-- Tables of the Better Auth factory, plus photo_key and is_admin on auth_user, and:
CREATE TABLE task (id, title, detail, limit_kind, proposed_by, submitted_at);
CREATE TABLE task_vote (task_id, admin_id, kind, points, cast_at, PRIMARY KEY (task_id, admin_id));
CREATE TABLE success (id, task_id, member_id, declared_at, proof_key, is_proof_admins_only, refused_at, refused_by);
CREATE TABLE member_task (task_id, member_id, touched_at, PRIMARY KEY (task_id, member_id));
CREATE TABLE competition_goal (id, points, set_by, set_at);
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
| competition_goal | own record, a single row | Moi, Équipe | "Un objectif de points pour chacun", who sets it delegated by the brief of 2026-12-22 |
| account_attempt | part of the sign-in | no screen | not asked, delegated by the brief of 2026-12-22 |
| auth_user | library: better-auth | Entrée | library, 2026-12-23 |
| auth_session | library: better-auth | Entrée | library, 2026-12-23 |
| auth_account | library: better-auth | Entrée | library, 2026-12-23 |
| auth_verification | library: better-auth | no screen | library, 2026-12-23 |
| auth_passkey | library: better-auth | no screen | library, 2026-12-23 |
| auth_signing_secret | library: better-auth | no screen | library, 2026-12-23 |

### Files to change

```
apps/mois-du-daron/                          // NEW: site, api, cdk, domain, test, VOCABULARY.md
.github/path-filters.yml, commitlint.config.js, knip.json, docs/VOCABULARY.md   // UPDATE: the app's name
docs/operator-backlog/mois-du-daron-first-admin.md                              // NEW: the exact SSM command
```

`infra/shared` does not change. A private bucket per stage holds the photos, with no CDN in front of it. Outside production it is emptied and deleted with the stack.

### Test strategy

- **Unit tests** at 100% on `domain/` and every `.core.ts`: vote outcomes, rounding, phases at the Paris midnight on both edges, period keys, records, ranking ties.
- **Back-end tests on Postgres**: two simultaneous declarations of one limit, limit change, refusal then new declaration, every admin route called by a member, private proof read by a stranger, by its author, by an admin and by a former admin, a proof key of somebody else, every write after the end, the test routes absent in production.
- **`/visual-validation`** walks every numbered step and each edge and error case at 375 × 812 px, moving the clock through the test route. It checks that no screen but a list scrolls. It drives input metrics only, so a green run says nothing of the output metric.
- **`/technical-validation`** reviews the diff.
- **Seeds** use invented French pseudos and tasks, never a real person's data. The repository is public.

## Production strategy

### Analytics

- **Input metrics:** the events `task_proposed`, `vote_cast`, `success_declared` (with or without a proof), `success_refused` and `member_signed_up`, through the product events every app emits. No threshold is set: seven people are too few for one.
- **Output metric:** the operator reads the race chart in the last week of January.

### Zero-defect strategy

- Expected refusals are one named error type with a closed list of reasons, mapped to a status in one pure function, and are not reported. Everything else reaches Sentry as in the other apps.
- An unreadable first-admin parameter leaves the app running without a first admin and adds a field to the wide event.
- **Manual smoke after deploy:** none required.
