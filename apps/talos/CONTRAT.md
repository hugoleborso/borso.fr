# Talos contract

Talos is a personal assistant for one person, its owner. Scheduled agent runs keep the owner's memory of notes, tasks and proposals up to date; this progressive web app is how the owner reads and edits that memory from a phone. It is served at `https://talos.borso.fr`.

The file formats below are those the memory tables render and keep, with the keys and headings of the former private repository, so they stay in French: they are data, not identifiers. Every example in this document is fictional.

## Principles

- **The database is the truth.** Every content route reads the memory tables ([`MEMORY-CONTRACT.md`](./MEMORY-CONTRACT.md)), and every write goes through the same validation as `POST /api/agent/changes` and records one `memory_event` per operation with the actor `pwa` and a French summary, such as `pwa : todo cochée …`; that summary is what the routes below call the commit message. No git repository is read or written. The git storage mode, with its `cutover` switch, was removed on 2026-10-28 ([ADR-2026-10-16T0716](../../docs/adr/2026-10-16T0716-talos-memory-in-the-database.md)).
- **What is not content lives in the database**: passkeys, WebAuthn challenges, push subscriptions, sessions, sign-in and client registration attempts (one counter row per address and purpose in `auth_attempt`) and routine runs. It follows [`docs/standards/11-database.md`](../../docs/standards/11-database.md): an Aurora DSQL cluster of its own, `talos-cluster` (`DsqlClusterStack`), and the `prod` schema (`DsqlSchema` through `PreviewableApp`), as pragma does. Drizzle tables live in each slice's `<slice>.schema.ts`; `pnpm --filter @borso-app/talos run db:generate` writes the migrations into `api/src/database/migrations/`, and the migration runner of `@borso/infra` applies them on deploy. Only `*.repository.ts` files reach the database.
- **Secrets** are SSM Parameter Store SecureStrings under the `/talos/` prefix (`TALOS_SSM_PREFIX`; the Lambda may read `/talos/*` and nothing wider): `vapid-public`, `vapid-private`, `bootstrap-code`, `notify-secret`, the agent tokens `agent-token-lecture`, `agent-token-build` and `agent-token-mac`, and optionally `fire-url`, `fire-token`, `secret-phrase`. Two settings that are not secret live under the same prefix as plain `String` parameters, so that this public repository holds neither: `claude-environment-talos` and `claude-environment-build`, the ids of the two Claude Code environments the links to Claude Code open.
- **One user.** Sign-in is by passkey through Better Auth's passkey plugin, built by `@borso/shared/account-handling` (relying party `TALOS_RP_ID` = `talos.borso.fr`); sessions and the key that signs their cookie live in the `auth_*` tables, so the former `session-hmac` parameter is no longer read. Consent to an assistant asks a fresh passkey with user verification, checked with `@simplewebauthn/server`. The first registration requires the bootstrap code read from SSM. Once a passkey exists, registration closes; a second passkey is added from a signed-in session.
- **The interface is in French only**, from one catalogue, `site/src/i18n/fr.json`. Identifiers, routes and API JSON fields are in English, per `borso/no-french-identifiers`. [`VOCABULARY.md`](./VOCABULARY.md) maps each French file key to its English name.
- **Production only.** There is no preview stage: a preview would serve the private repository's content on a `preview.borso.fr` host. See [ADR-2026-10-06T2302](../../docs/adr/2026-10-06T2302-talos-deploys-to-prod-only.md).

## File formats

### `focus.md`

```markdown
---
maj: 2026-10-05
---
# Focus du moment

- **Préparer l'atelier client** — la date approche | horizon: 2026-10-05
- **Organiser le voyage à Lisbonne** — billets à réserver avant le 16 | horizon: 2026-10-15
- **Écrire les objectifs du trimestre** — demandés par Alice | horizon: 2026-10-15
```

Three items at most. `pourquoi` (the text after the dash) and `horizon` are optional.

### `todo.md`

```markdown
# Todo

- [ ] Envoyer le devis à Acme | échéance: 2026-10-05 | engagement: engagements/2026-10-05-devis-acme | src: sources/2026/10/04/appel-acme.md | ajouté: 2026-10-04
- [ ] Relire le contrat | src: https://exemple.fr/fil/42 | ajouté: 2026-10-04
- [x] Réserver la salle de sport | échéance: 2026-10-05 | src: gmail 19c56c593c4f42c8 | ajouté: 2026-10-04 | fait: 2026-10-05
```

A line's id is `sha1(text + "|" + ajouté)` cut to 10 hexadecimal characters. Attributes after `|` are optional and in any order; unknown attributes are kept as they are when the line is rewritten.

`src` names the item the todo came from, and is optional. The app reads it three ways:

- a path of the repository, with or without `.md`, such as `sources/2026/10/04/appel-acme.md`: shown rendered from markdown;
- a web address starting with `http://` or `https://`: shown as a link;
- anything else, such as a mail identifier: shown as it is written.

Three attributes the agent writes are read by the app. `sujet` is the slug of the page of the todo's topic (an entry of the state `sujets`). The ready step is two attributes: `pret_lien`, an absolute `http://` or `https://` address of what Talos prepared, and `pret_recap`, one line saying what it holds. A todo is « prêt » (ready) only when `pret_lien` is such an address; `pret_recap` alone makes nothing ready. When an attribute appears twice, the last one wins.

```markdown
- [ ] Remplir le formulaire Acme | échéance: 2026-12-09 | ajouté: 2026-12-05 | sujet: second-brain/projets/revue-atlas | pret_lien: https://exemple.fr/formulaire | pret_recap: Formulaire rempli, reste à signer
```

### `todo-taff.md`

The day-to-day work of the owner's assignments, in the same format as `todo.md` under the heading `# Todo taff`: same id, same attributes, same rewriting rules. The app shows it on the Todo screen, merged with `todo.md`, each of its rows wearing « taff », and never on the « Jour » screen's todos. Its commits name it: `pwa : todo taff cochée « … »`, `pwa : todo taff ajoutée « … »`, and so on.

The `sources` key of a commitment's front matter follows the same three rules, one value or a list in brackets (`sources: ["sources/…md", "gmail 1a0f…", "https://…"]`).

### Proposals: `etat/propositions/AAAA-MM-JJ-<slug>.md`

```markdown
---
type: proposition
categorie: action        # action | initiative | idee | logistique | construction | apprentissage
statut: proposee         # proposee | acceptee | refusee | faite | expiree
titre: Décaler la réunion d'équipe pour l'atelier client
priorite: haute          # haute | normale | basse
cree: 2026-10-04
expire: 2026-10-05
---
## Pourquoi
…

## Ce que Talos propose
The exact draft (email, message, change) that runs if the owner accepts.

## Options
- mardi
- jeudi
- pas cette semaine

## Décision
```

« Options » is optional. When Talos asks for a choice rather than a yes or no, it lists 2 to 4 choices there, one `- ` item each, short enough for a button. The PWA then shows one button per choice instead of Accept, with Refuse and Comment kept. A section with fewer than two non-empty items counts as no options, and the card offers Accept as before. The long-press sheet of a proposal with options offers Refuse only, because the choice is made on the card.

On a decision the API sets `statut` to `acceptee` or `refusee`, appends a line `- 2026-10-05 10:12 : acceptée — <comment>` under « Décision », and, for an acceptance only, fires the routine (see below). A refusal is recorded in the memory and fires nothing; the next scheduled run reads it. Talos later sets the status to `faite`.

A chosen option is an accepted decision. Its line names the choice in brackets, `- 2026-10-05 10:12 : acceptée (jeudi) — <comment>`, and `statut` is `acceptee`. A run reads the choice from the last decision line once `statut` is `acceptee`.

While the status is still `acceptee` or `refusee`, the owner can cancel the decision: the API sets `statut` back to `proposee` and appends a line `- 2026-10-05 10:13 : décision annulée` under « Décision », without firing any run. Earlier lines are never removed, so the section keeps the whole history. A proposal that is `faite` or `expiree` can no longer be cancelled. A run that reads a proposal must therefore take its status from the front matter, not from the last line it finds under « Décision ».

#### Learnings: one proposal per friction, category `apprentissage`

A learning is the fix Talos drew from one friction, written as one proposal of its own, never grouped with others.

~~~markdown
---
type: proposition
categorie: apprentissage
statut: proposee
titre: Le scan calcule la date de reprise par un script   # the fix, in one line
priorite: normale
cree: 2026-12-13
destination: controle     # controle | skill | regle | exemple | sans-suite
branche: apprendre/2026-12-13-reprise
commit: 139ae83
---
## Pourquoi
What happened, in the owner's own words.

## Diff

```diff
-debut = 2025
+debut = calculer_debut()
```

## Décision
~~~

Talos writes it with `proposal.upsert` and `category: "apprentissage"`; `destination`, `branche` and `commit` go in `attributes`. `expire` is ignored: a learning stays pending until the owner decides it, and Talos never sets it to `expiree`. The PWA lists learnings in the « Apprentissages » view of « Décider », opened at `/learnings`, and nowhere else. Accepting one fires the routine like any acceptance, with the line `proposition: etat/propositions/<slug>`; the run merges `branche` into `main`, then sets `statut` to `faite`. A refusal fires nothing; the next run that reads it deletes `branche`, because the sheet tells the owner « Si tu refuses, rien n'est fusionné et Talos supprime la branche. ». Each row of the view says what accepting changes, from `destination` and the first `+++ b/<path>` line of the diff, so the diff must be a unified diff with those headers.

### Daily brief and activity: `journal/AAAA-MM-JJ.md`

One file per day, starting with `# 2026-10-08`, then `## ` sections. The brief is the section whose line is exactly `## Brief envoyé`. It ends at the next line starting with `## ` or at the end of the file; it holds markdown without an inner `## ` heading, and a `---` inside it does not end it. A file holds one brief at most. The « Jour » screen shows neither the brief nor the other headings; the history lists the past briefs.

The history lists the files whose name matches `^\d{4}-\d{2}-\d{2}\.md$` and that hold the section; the date is the file name.

### Weekly reviews: `journal/AAAA-Sxx-hebdo.md`

One file per ISO week, named after `^\d{4}-S\d{2}-hebdo\.md$`. The whole file is the review. Its title is the first `# ` line, such as `# Revue hebdo 2026-S41 (5 – 11 octobre 2026)`, and its `## ` sections are optional. The history sorts them by file name, newest first.

### Birthdays: `etat/anniversaires.json`

```json
{
  "genere": "2026-10-08T03:03:00+02:00",
  "anniversaires": [{ "page": "second-brain/personnes/bruno-petit", "titre": "Bruno Petit", "date": "2026-10-20", "dans_jours": 12, "age": 58 }]
}
```

Written by the runs every night, read by the app. `anniversaires` holds the birthdays of the next 15 days, sorted by `dans_jours`; `age` may be `null`; `page` has no `.md`. The file may date from the day before, so the API moves `dans_jours` by the days elapsed since `genere` and drops a birthday that has passed. A missing or unreadable file shows nothing; an entry the API cannot read is skipped.

### Drafts: `etat/brouillons/AAAA-MM-JJ-<slug>.md`

```markdown
---
type: brouillon
canal: gmail              # gmail | slack | linkedin | whatsapp | imessage | autre
destinataire: "Alice Martin [[second-brain/personnes/alice-martin]]"
sujet: Un café ?          # the subject of an email, empty for the other channels
lien:                     # URL of the Gmail or Slack draft, else empty
statut: pret              # pret | envoye | abandonne
cree: 2026-10-08
src: sources/2026/10/08/relance.md
proposition:              # slug of a linked proposal, optional
envoye:                   # AAAA-MM-JJ, set with statut: envoye
---
The body is the exact text to copy.
```

Only the `.md` files of the folder are drafts (it also holds a `.gitkeep`). `destinataire` may name several people separated by commas, each with an optional `[[page]]` link. The app writes `statut` and `envoye` and nothing else: never another field, never the body. « Envoyé » sets `statut: envoye` and `envoye: <today>`, « Abandonner » sets `statut: abandonne`, and the « Annuler » of the toast sets `statut: pret` back and empties `envoye`.

### Commitments: `engagements/*.md`

```markdown
---
type: engagement
sens: moi->eux      # moi->eux (the owner promised) | eux->moi (owed to the owner)
qui: "[[second-brain/personnes/alice-martin]]"
quoi: Envoyer le devis
echeance: 2026-10-14        # a day, optionally followed by a time
statut: ouvert      # ouvert | fait | abandonne
---
# Envoyer le devis à Acme
```

The app reads the open ones only (`statut: ouvert`). Title = first `# ` heading, else `quoi`, else the path. `qui` is a wikilink to a person's page or a plain name. It never writes them.

### Recurring tasks: `etat/recurrentes.json`

```json
{
  "genere": "2026-11-11T18:06:25+01:00",
  "taches": [{ "id": "veille-meteo", "titre": "Veille météo", "cadence": "hebdomadaire", "routine": "nuit", "quoi": "Relever les prévisions de la semaine.", "dernier": "2026-11-05", "prochain": "2026-11-12", "due": false }]
}
```

The memory state `recurring`, written by the agent and only read by the app. `cadence` is `hebdomadaire`, `mensuelle` or `trimestrielle` and `routine` is `nuit`, `dimanche` or `collecte-mac`; any other value is shown as written. `dernier` is null or absent when the task never ran. `due` is true once `prochain` is reached.

### Freshness: `etat/fraicheur.json`

```json
{
  "genere": "2026-11-11T20:10:00+01:00",
  "en_retard": 67,
  "pages": [{ "slug": "second-brain/domaines/jardin", "titre": "Jardin", "type": "domaine", "proximite": 4, "resume_le": "2026-10-08", "faits": 4, "faits_englobes": 20, "retard": 120 }]
}
```

The memory state `freshness`, written by the agent every night and only read by the app. `en_retard` counts every page whose summary is late; `pages` holds the 30 most late ones. `retard` is the facts learned since the summary, on the page (`faits`) and on the pages it contains (`faits_englobes`), times the closeness. `resume_le` is the day of the summary, by the rule of [`MEMORY-CONTRACT.md`](./MEMORY-CONTRACT.md) §3.

### Day plan: `etat/aujourdhui.json`

```json
{
  "genere": "2026-12-07T07:17:00+01:00",
  "date": "2026-12-07",
  "lieu": "Lyon",
  "une_ligne": "Revue Atlas à 14:00",
  "reunions": [
    { "debut": "2026-12-07T14:00:00+01:00", "titre": "Revue trimestrielle Atlas", "prepa": "second-brain/reunions/2026-12-07-revue-atlas", "compte": true },
    { "debut": "2026-12-07T09:30:00+01:00", "titre": "Point équipe", "compte": false }
  ],
  "taches": ["a1b2c3d4e5", "f6a7b8c9d0", "0e1f2a3b4c"]
}
```

The memory state `aujourdhui`, written by the morning brief and only read by the app (`GET /api/day-plan`). `reunions` are today's meetings, `compte` saying which ones matter and `prepa` the slug of their preparation page; `taches` are the ids of the personal todos picked for the day, in order. `une_ligne` is the text of the morning notification (`POST /notify`), which the app does not read.

### Week load: `etat/semaine.json`

```json
{
  "genere": "2026-12-07T03:00:00+01:00",
  "du": "2026-12-07", "au": "2026-12-13",
  "note": 4,
  "verdict": "chargee",
  "conseil": "Semaine chargée, garde tes soirées pour te reposer.",
  "jours": [{ "date": "2026-12-07", "heures_reunion": 5.5, "heures_a_confirmer": 1, "soiree": "Dîner chez des amis", "soiree_type": "reunion", "charge": "orange", "sport": null }],
  "echeances": 3,
  "sources_ko": []
}
```

The memory state `semaine`, written by the agent every night and only read by the app (`GET /api/week-load`). `note` runs from 1 (calm) to 5 (intense); `verdict` is `legere` (note 1 or 2), `normale` (3) or `chargee` (4 or 5); `charge` is `vert`, `orange` or `rouge`; `heures_reunion` and `heures_a_confirmer` are hours, the second the meetings not yet accepted; `soiree` is the evening's title, or absent; `soiree_type` is optional, `reunion` when the evening is a meeting with others and `bloc` when it is the owner's own block; `sport` is a proposed slot as text, or `null`. The assistant's `week` section reads its `markdown` key, which the app ignores.

### Topics: `etat/sujets.json`

```json
{
  "genere": "2026-12-07T03:00:00+01:00",
  "sujets": [{ "page": "second-brain/projets/revue-atlas", "titre": "Revue Atlas", "meteo": "orange", "raison": "Revue jeudi 14:00, chiffres à consolider", "engagements": ["engagements/2026-12-09-budget-acme"] }]
}
```

The memory state `sujets`, written by the agent every night and only read by the app (`GET /api/topics`). `meteo` is `vert` (it moves without the owner), `orange` (it needs his push) or `rouge` (it is blocked). `engagements` lists the commitments of the topic, by path.

### Last runs: `etat/dernier-scan.json`

```json
{
  "scan": { "date": "2026-10-09T03:24:10+02:00", "par": "nuit", "sources_ok": 9, "sources_ko": ["Strava"] },
  "collecte_mac": { "date": "2026-10-08T23:10:00+02:00", "sources_ok": 5, "sources_ko": [] }
}
```

Written by the runs, read by the app. `par` is `nuit`, `brief` or `session`. A missing key means that run never happened; a missing or unreadable file shows nothing.

### Graph

`etat/graphe.jsonl` (one relation per line: `source`, `relation`, `cible`, `depuis`, `jusqua`, `vu`, `src`), the pages `second-brain/**.md`, `engagements/*.md`, `objectifs/*.md` (simple YAML front matter, title = first `# ` heading), and `index.md`.

A page may carry `proximite:` in its front matter, an integer that Talos computes. It runs from 0 to 5 for a page of every type, and each level has a name. For a page of type `personne`: 5 « Intimes », 4 « Proches », 3 « Amis », 2 « Copains », 1 « Bonnes relations », 0 « Contacts ». For every other type the score says how much the page matters to the owner: 5 « Au cœur », 4 « Important », 3 « Suivi », 2 « Secondaire », 1 « Contexte », 0 « Périphérie ». A 0 is a score, not an absence. Any other value is ignored, and a page without a valid score counts as 2. « Autour de » centres the page of type `moi` by default, orders its neighbours by role then by this score, and keeps the highest scores when more than 12 neighbours leave no room for all.

The relation decides how a neighbour reads from the centred page's side: each verb has a role when the neighbour is its source and one when it is its target (« employeur » for the target of `travaille_chez`), and an unknown verb reads as itself with spaces (`site/src/components/organisms/graph-roles.core.ts`, wording in `site/src/i18n/fr.json`). A relation whose `jusqua` has passed is drawn dashed and paler. `vu` travels with each edge; the screen does not read it.

### Talking to Talos

The tab bar ends with « Parler à Talos », on every screen. It opens a new Claude Code session on the private repository, in the build environment (`claude-environment-build`, « Talos build »), with no prompt, so the composer opens empty:

```
https://claude.ai/code/new?repo=<GITHUB_REPO>&environment=<environment id>
```

No prompt the PWA writes says « Tu es Talos ». The agent repository's CLAUDE.md already says it, and a test on the French catalogue refuses the phrase. A prompt that is empty leaves `q` out of the link.

`/talk` answers the same link and leaves for it at once, replacing itself in the history; the manifest's « Parler à Talos » shortcut (a long press on the icon, on Android) opens it. Until the target is read the link has no address and is shown dimmed. The PWA no longer sends messages: the Message screen and `POST /api/routine/runs` were removed.

The path and the parameter names are the ones both readers of the link accept. `https://claude.ai/code/...` is a universal link: on a phone with the Claude app installed, the app opens it and reads only the `code/new` route with `q` and `repo` (support article « Open the Claude mobile app with a link »), so the older `https://claude.ai/code?prompt=` form landed in the app with an empty prompt. Without the app, the browser opens the same link, and the web reads `q` and `repo` as aliases of `prompt` and `repositories` (Claude Code web quickstart, « Pre-fill sessions »). Both readers side by side: [`docs/knowledge/claude-code-links-open-in-the-app-on-a-phone.md`](../../docs/knowledge/claude-code-links-open-in-the-app-on-a-phone.md). The app documents no `environment` parameter, so a session started from the app may run in its default environment.

From the iOS home-screen app (`navigator.standalone`), the link is written with the app's own scheme, `claude://code/new?repo=…&q=…`, opens in place rather than in a new tab, and carries no `environment`: given one, the Claude app drops the whole link and shows its session list (tested by Hugo on 2026-10-24). The session then starts in the app's default environment, to change in the composer. Everywhere else the link stays `https://` and keeps `environment`.

Each value is encoded with `encodeURIComponent`. An environment whose setting is missing is left out of the link, and Claude Code then picks its default one.

« Discuter » and the scan button also copy their prompt to the clipboard on the tap, and a toast says so. « Parler à Talos » does not: its prompt is one line, and copying it would overwrite the clipboard on every tap. Opened from the home-screen app on a phone, the link can land in the Claude app with an empty prompt; Hugo then pastes it.

## API

Every route is under `/api`, JSON, and needs the `talos_session` cookie (HttpOnly, Secure, SameSite=Strict, HMAC-signed, 30 days) unless stated otherwise. Errors are `{ "error": "<French message>" }` with the matching HTTP status. The `AppRouter` type exported by `api/src/app.ts` is the contract the site's Hono client compiles against.

### Sign-in (no session)

| Method | Route | Body | Response |
|---|---|---|---|
| GET | `/session` | | `{ signedIn: boolean, registered: boolean }` |
| POST | `/auth/registration/options` | `{ code?: string }` (required while no passkey exists) | WebAuthn registration options |
| POST | `/auth/registration/verification` | `{ response }` | `{ ok: true }` + cookie |
| POST | `/auth/login/options` | | WebAuthn authentication options |
| POST | `/auth/login/verification` | `{ response }` | `{ ok: true }` + cookie |
| POST | `/auth/logout` | | `{ ok: true }` + cleared cookie |
| GET | `/health` | | `{ ok: true }` (probe, touches no database) |

The two registration routes also accept a session: that is how a second passkey is added, without a code.

### Passkeys (session required)

| Method | Route | Body | Response |
|---|---|---|---|
| GET | `/auth/passkeys` | | `{ items: { id, createdAt }[] }` (oldest first, `createdAt` in ISO 8601) |
| DELETE | `/auth/passkeys/:id` | | `{ ok: true }`; 404 when unknown, 409 when it is the last one, so the owner can never lock themselves out |

### Content (session required)

| Method | Route | Body | Response |
|---|---|---|---|
| GET | `/today` | | `{ pendingProposalCount: number, commitmentCounts: { owed, awaited } (all open ones), readyDraftCount: number, lastRuns: { scan: RunReport \| null, macCollection: RunReport \| null } \| null }`: the badge of « Décider », the count lines of « Ailleurs dans Talos » and the scan line of Réglages |
| GET | `/day-plan` | | `{ plan: DayPlan \| null }` from the state `aujourdhui`. `null` when the state is missing, is not JSON, has no `genere` or no valid `date`, or its `date` is not today in Europe/Paris, so yesterday's plan never shows as today's. A meeting without a `debut` carrying an offset, or without a `titre`, is dropped; `compte` other than `true` reads as `matters: false`; an absent or empty `prepa` as `prepPage: null`; an entry of `taches` that is not text is dropped. Read only |
| GET | `/week-load` | | `{ week: WeekLoad \| null }` from the state `semaine`. `null` when the state is missing or unreadable, or when today (Europe/Paris) is before `du` or after `au`. A `note` other than an integer from 1 to 5 reads as `score: null`, an unknown `verdict` or `charge` as `null`, a non-numeric or negative `heures_reunion` or `heures_a_confirmer` as 0, a `soiree_type` other than `reunion` or `bloc` as `eveningKind: null`; a day without an ISO `date` is dropped and the days are sorted by date. `sources_ko` and `markdown` are not read. Read only |
| GET | `/topics` | | `Topics` from the state `sujets`, in its order; `{ generatedAt: null, topics: [] }` when the state is missing or unreadable. A topic without `page` or `titre` is dropped, an unknown `meteo` reads as `weather: null`, a non-list `engagements` as `[]`, and each entry of `engagements` loses a trailing `.md`, so it compares with `Commitment.path`. Read only |
| GET | `/commitments` | | `{ items: Commitment[] }`: the open commitments in four groups, each soonest due first: due today or in the seven days that follow (today read in Europe/Paris), then overdue, then due later, then undated |
| DELETE | `/commitments/:path` | | `{ ok: true }`. Applies `commitment.delete` with actor `pwa` (`pwa : engagement supprimé <path>`): the commitment and its relations are deleted, its todos keep living without it. 404 `Engagement introuvable.` when the path names no commitment |
| GET | `/birthdays` | | `{ generatedAt: string \| null, birthdays: UpcomingBirthday[] }`, counted from today |
| GET | `/recurring-tasks` | | `{ generatedAt: string \| null, tasks: RecurringTask[] }` in the order of the state; a task that does not parse is dropped, an unknown cadence or routine is kept as written, and a missing or unreadable state answers `{ generatedAt: null, tasks: [] }` |
| GET | `/freshness` | | `{ generatedAt: string \| null, lateCount: number, pages: LatePage[] }` in the order of the state, a `LatePage` being `{ slug, title, kind, closeness: number \| null, summarizedOn, factCount, containedFactCount, lateness }`; a page that does not parse is dropped, and a missing or unreadable state answers `{ generatedAt: null, lateCount: 0, pages: [] }`. Read only |
| GET | `/drafts` | | `{ items: Draft[] }` (newest first) |
| DELETE | `/drafts/:slug` | | `{ ok: true }`. Applies `draft.delete` with actor `pwa` (`pwa : brouillon supprimé <slug>`): the draft is flagged `removed` in the memory and reads as absent everywhere; Gmail and Slack are not touched. 404 `Brouillon introuvable.` when unknown or already deleted |
| PATCH | `/drafts/:slug` | `{ status: "envoye" \| "abandonne" \| "pret" }` | `Draft`. `envoye` and `abandonne` only from `pret`, `pret` only from `envoye` or `abandonne`; 409 otherwise, 404 when unknown. Commits `pwa : brouillon envoyé <slug>`, `pwa : brouillon abandonné <slug>` or `pwa : brouillon remis prêt <slug>` |
| GET | `/history` | | `{ briefs: { date }[], reviews: { week, title }[] }`, newest first |
| GET | `/history/briefs/:date` | | `{ date, markdown }`; 404 when that day has no brief |
| GET | `/history/reviews/:week` (`AAAA-Sxx`) | | `{ week, title, markdown }`; 404 when unknown |
| GET | `/focus` | | `Focus`, each item with `topic` when it has one |
| PUT | `/focus` | `{ items: FocusItem[] }` (8 at most, 3 recommended, each `{ title, why?, horizon?, topic? }`) | `Focus` |
| GET | `/focus/candidates` | | `FocusCandidates` from the state `focus_candidats`: `{ generatedAt, candidates: { title, why, horizon, topic }[] }`, in the order of the state; `{ generatedAt: null, candidates: [] }` when the state is missing, unreadable or holds no list `candidats`. A candidate whose title fails the focus title rule is dropped; a `why` failing the text rule, a `horizon` that is not `AAAA-MM-JJ` and a `sujet` that is not a one-line text read as `null`. Read only |
| GET | `/todos` | | `{ items: Todo[] }` |
| POST | `/todos` | `{ text, dueDate? }` | `Todo`, status 201 |
| PATCH | `/todos/:id` | `{ done?, text?, dueDate? }` | `Todo` |
| DELETE | `/todos/:id` | | `{ todo: Todo, line, position }`: the line is removed from `todo.md` (commit `pwa : todo supprimée « … »`); `line` is the removed line and `position` its rank among the task lines, from 0. 404 when unknown |
| POST | `/todos/restorations` | `{ line, position }` | `Todo`, status 201: the line goes back before the task now at `position`, or after the last task (commit `pwa : todo restaurée « … »`). 409 when the same task is already there, 400 when `line` is not a task line |
| | `/work-todos`, `/work-todos/:id`, `/work-todos/restorations` | | The five `/todos` routes above, on `todo-taff.md`, with `todo taff` in place of `todo` in the commit messages |
| GET | `/proposals?status=proposee` | | `Proposal[]` (newest first) |
| POST | `/proposals/:slug/decision` | `{ decision: "acceptee" \| "refusee", option?: string (200 characters at most), comment? }` | `Proposal`; 409 when the proposal is not `proposee`; 400 `{ "error": "Ce choix n'est pas proposé." }`, recording nothing, when `option` is not one of the proposal's `options`, when `option` comes with `refusee`, or when `acceptee` comes without `option` on a proposal that has options |
| DELETE | `/proposals/:slug/decision` | | `Proposal` back to `proposee`; 409 when the status is not `acceptee` or `refusee`, 404 when unknown. Fires no run |
| GET | `/graph?date=AAAA-MM-JJ` | | `{ nodes: { id, title, type, proximity?, createdOn? }[], edges: { source, target, relation, since?, until?, seen?, createdOn?, isClosed }[] }`: `proximity` is the page's valid `proximite` (0 to 5), absent otherwise; `createdOn` is the Europe/Paris day the row was written, absent on a node made up for a relation's unknown end; with `date`, only the relations begun by that date, and `isClosed` when their `jusqua` ended before it; without `date`, `isClosed` for every relation with a `jusqua` |
| GET | `/pages/*` (path without `.md`, under `second-brain/`, `engagements/`, `objectifs/`, `journal/` or `sources/`, or `index`) | | `{ path, title, type, frontMatter: Record<string,string>, markdown, outgoingLinks: string[], incomingLinks: string[] }` |
| GET | `/search?q=` | | `{ path, title, excerpt }[]` (20 at most, title matches before content matches) |
| GET | `/routine/runs` | | `{ items: RoutineRun[] }`: the 20 most recent runs, newest first |
| GET | `/messages/claude-code` | | `{ repository, environments: { talos: string \| null, build: string \| null } }`: `GITHUB_REPO` (the repository Claude Code opens) and the two environment settings, `null` when a setting is missing |
| GET | `/push/public-key` | | `{ key }` (public VAPID key) |
| POST | `/push/subscriptions` | `PushSubscriptionJSON` | `{ ok: true }` |
| DELETE | `/push/subscriptions` | `{ endpoint }` | `{ ok: true }` |
| POST | `/push/test` | | `{ ok: true, delivered, removed }`: a test notification to every subscription, with the same expiry rules as `/notify` |

The values `proposee`, `acceptee`, `refusee`, `pret`, `envoye`, `abandonne`, the categories, the priorities and the channels are the repository's: data, not identifiers.

The types are inferred from `AppRouter` and each slice's Zod schemas, never written twice by hand:

```ts
type FocusItem = { title: string; why?: string; horizon?: string };
type Focus = { updatedOn: string | null; items: FocusItem[] };
type ReadyStep = { link: string; recap: string | null };
type Todo = { id: string; text: string; done: boolean; dueDate?: string; commitment?: string; source?: string; addedOn?: string; doneOn?: string; topic?: string; ready?: ReadyStep };
type Weather = 'green' | 'orange' | 'red';
type PlannedMeeting = { startsAt: string; title: string; prepPage: string | null; matters: boolean };
type DayPlan = { generatedAt: string; date: string; place: string | null; meetings: PlannedMeeting[]; todoIds: string[] };
type WeekDay = { date: string; meetingHours: number; hoursToConfirm: number; evening: string | null; eveningKind: 'meeting' | 'block' | null; load: Weather | null; sport: string | null };
type WeekLoad = { generatedAt: string; from: string; to: string; score: number | null; verdict: 'light' | 'normal' | 'busy' | null; advice: string | null; deadlineCount: number | null; days: WeekDay[] };
type Topic = { page: string; title: string; weather: Weather | null; reason: string | null; commitmentPaths: string[] };
type Topics = { generatedAt: string | null; topics: Topic[] };
type Commitment = { path: string; title: string; direction: 'owed' | 'awaited' | null; counterpart?: string; counterpartName?: string; action?: string; dueDate?: string };
type RunReport = { at: string; trigger?: string; failedSources: string[] };
type Proposal = { slug: string; category: string; status: string; title: string; priority: string; createdOn: string; expiresOn?: string; why: string; draft: string; options: string[]; decisions: string[] };
type UpcomingBirthday = { page: string; title: string; date: string; daysUntil: number; age: number | null };
type RoutineRun = { id: string; firedAt: string; trigger: 'proposition' | 'message'; subject: string; sessionUrl: string | null };
type Draft = { slug: string; channel: string; recipients: { name: string; page?: string }[]; subject?: string; link?: string; status: string; createdOn: string; source?: string; proposal?: string; sentOn?: string; body: string };
```

### Assistant connector (outside `/api`)

The owner adds `https://talos.borso.fr/mcp` as a custom connector in his Claude account. These routes sit at the root of the domain, as OAuth and MCP clients expect, and CloudFront sends them to the API. OAuth errors are `{ "error": "<RFC code>" }` (`invalid_client`, `invalid_grant`…), not French messages. Decision record: [ADR-2026-11-29T1244](../../docs/adr/2026-11-29T1244-talos-is-its-own-oauth-server-with-a-passkey-at-consent.md).

| Method | Route | Body | Response |
|---|---|---|---|
| GET | `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | | RFC 9728 metadata: resource `https://talos.borso.fr/mcp`, authorization server `https://talos.borso.fr` |
| GET | `/.well-known/oauth-authorization-server` | | RFC 8414 metadata: code flow, PKCE `S256`, public clients only |
| POST | `/oauth/register` | RFC 7591 registration | 201 client information. Redirect addresses are `https://` or loopback `http://`; ten clients an hour per address, then 429. A client older than 30 days with no grant is deleted at the next registration |
| GET | `/oauth/authorize` | query of the code flow | 302 to `/oauth/consent` with the same query; 400 `{ error }` for an unknown client or redirect address, never a redirect |
| POST | `/oauth/authorize/options` | `{ authorization }` | `{ clientName, options, refusalRedirect }`, the options of a passkey assertion with user verification required |
| POST | `/oauth/authorize/approval` | `{ authorization, response }` | `{ redirectTo }` holding the code and the `state`. The assertion is verified as at sign-in, under the same attempt limit, and sets no cookie |
| POST | `/oauth/token` | form: `authorization_code` with the PKCE verifier, or `refresh_token` | opaque access token (one hour) and refresh token (90 days). A code works once; every refresh rotates both tokens, and an older refresh token of the grant revokes it |
| POST | `/oauth/revoke` | form: `token` | always 200 `{}` |
| POST | `/mcp` | MCP over Streamable HTTP, bearer access token | the tools of [`MEMORY-CONTRACT.md`](./MEMORY-CONTRACT.md) §10 |

Session required, under `/api`:

| Method | Route | Body | Response |
|---|---|---|---|
| GET | `/oauth/grants` | | `{ items: { id, clientName, createdAt, lastUsedAt }[] }`, newest first; `clientName` is `null` when the client row is gone, and the grant is still listed |
| DELETE | `/oauth/grants/:id` | | `{ ok: true }`, known or not; the grant's tokens stop working at the next call |

### Machine (no session, bearer token)

| Method | Route | Auth | Body | Effect |
|---|---|---|---|---|
| POST | `/notify` | `Authorization: Bearer <notify-secret>`, or any agent token (`/talos/agent-token-*`), so a run that holds the agent token needs no second secret | `{ title, message, urgent?: boolean, url?: string }` | Web push to every subscription; expired subscriptions (404/410) are deleted. Answers `{ ok: true, delivered, removed }`. `url` is a path of the site, starting with one `/`, 500 characters at most, that a tap on the notification opens: `/proposals/<slug>` for the card of one proposal (`/proposals/2026-11-11-faits` for `etat/propositions/2026-11-11-faits.md`), `/` by default. Called by the scheduled runs. The morning brief is `{ title: "Talos", message: <une_ligne of aujourdhui>, url: "/" }`, sent once a day after the run writes `aujourdhui`; the Sunday review sends `{ title: "Talos", message: "Ton focus de la semaine t'attend", url: "/focus" }` after it writes `focus_candidats`, and `{ title: "Talos", message: "N apprentissages à trancher", url: "/learnings" }` when learnings wait |

### Machine: memory API

The tables, the page rendering, the agent routes under `/api/agent/*`, the `POST /api/agent/changes` write path are specified in [`MEMORY-CONTRACT.md`](./MEMORY-CONTRACT.md), which every lot of the migration implements. The agent routes take `Authorization: Bearer <token>`, where the token is one of the SecureStrings `/talos/agent-token-lecture`, `/talos/agent-token-build` and `/talos/agent-token-mac`; a wrong or missing token answers 401 `{ "error": "jeton invalide" }`. A `proposal.status`, `draft.status` or `commitment.status` also writes `statut` (and, for a draft, `envoye`) into the stored front matter, so the rendered page agrees with the columns; a draft that is not `envoye` loses its sending day. Decision record: [ADR-2026-10-16T0716](../../docs/adr/2026-10-16T0716-talos-memory-in-the-database.md).

### Memory specifics

The routes above answer from the memory tables; what the files alone did not say:

- A todo id is the stored id, the old 10-hexadecimal one or a uuid, and every todo route accepts both. A deleted todo is flagged `removed`; its restoration clears the flag and keeps its place, and a line the memory never held is added at the end.
- `/pages/*` accepts any slug of the memory (entity, commitment, proposal, draft, source, journal entry, document), rendered as markdown, with the links the memory computes.
- `/search` is the memory search (accent- and case-insensitive, titles and aliases first), 20 hits at most, the path being the slug.
- `/graph` draws the non-archived entities and the commitments as nodes and the stored relations as edges, with the same date rule.

| Content | Table |
|---|---|
| `todo.md`, `todo-taff.md` | `memory_todo`, lists `personal` and `work` |
| `focus.md` | `memory_focus_item`, and the state `focus.updated_on` |
| proposals | `memory_proposal`: a decision or a cancellation is `proposal.status` with the line under « Décision » and `expectedStatus` set to the status the route read. Of two decisions, or two cancellations, sent together exactly one is written; the other answers 409 (`Cette proposition est déjà tranchée.` or the cancellation refusal), fires nothing and stores no run |
| drafts | `memory_draft`: `draft.status` |
| commitments | `memory_commitment` |
| `journal/` (brief, activity, history) | `memory_journal_entry` |
| `etat/anniversaires.json`, `etat/dernier-scan.json`, `etat/recurrentes.json`, `etat/fraicheur.json`, `etat/aujourdhui.json`, `etat/semaine.json`, `etat/sujets.json` | the states `anniversaires`, `last_scan`, `recurring`, `freshness`, `aujourdhui`, `semaine` and `sujets` |
| graph, pages | `memory_entity`, `memory_relation`, rendered as in [`MEMORY-CONTRACT.md`](./MEMORY-CONTRACT.md) §3 |

### Firing a run

An acceptance of a proposal, with or without a chosen option, calls `POST <fire-url>` with `Authorization: Bearer <fire-token>`, the headers `anthropic-beta: experimental-cc-routine-2026-04-01` and `anthropic-version: 2023-06-01`, and `{ "text": "<secret-phrase>\n<trigger>: <subject>" }`. The line is `proposition: etat/propositions/<slug>`. When the owner chose an option, a third line follows it, `choix: <option>` (`choix: jeudi`), so the session knows the choice without reading the proposal; a decision without an option sends the same two lines. Runs fired by the former Message screen, with the line `message: <the whole text>`, stay in the table with the trigger `message`. The assistant connector's `start_claude_code_session` fires the line `message: [mcp-run <id>] <instruction>`, where `<id>` is the uuid of the run it stores, and answers `{ id, sessionUrl }`. When the session ends, the routine writes its result to the state `mcp-runs.<id>`.

The endpoint answers `{ "type": "routine_fire", "claude_code_session_id": "session_…", "claude_code_session_url": "https://claude.ai/code/session_…" }` (read in the Claude Code documentation on 2026-11-11; the endpoint is a research preview).

Each successful fire is stored as a **routine run**, one row of the `routine_run` table: `id` (uuid), `fired_at`, `trigger` (`proposition` or `message`), `subject` (the proposal's memory slug, or the message cut to 200 characters; a run the assistant connector started is a `message` run whose subject starts with `[mcp-run <id>]`) and `session_url`. The address is kept only when it is `https://claude.ai/code/` followed by letters, digits, `_`, `-` or `/`, 300 characters at most; anything else, or an answer that is not JSON, is stored as null. Decision record: [ADR-2026-11-11T1306](../../docs/adr/2026-11-11T1306-talos-keeps-the-conversation-of-each-routine-run.md).

For a decision, the answer and the status never depend on the fire. Without `fire-url`, or when the fire fails, the decision is still recorded, no run is stored, and the next scheduled run picks the decision up. A run that cannot be stored is reported and does not fail the decision. A refusal and a cancellation fire nothing and store nothing.

## Discussing an item with Talos

A long press (450 ms, cancelled by a move) on any item of data opens an action sheet: « Discuter » first, then the quick actions of that item (check, edit, delete, accept, refuse, take back, open). « Discuter » opens the same Claude Code link as « Parler à Talos », on the reading environment, with the prompt « Lis dans la mémoire l'élément cité ci-dessous et discutes-en avec Hugo. » followed by the sentence « Tu vas discuter <phrase of the kind> « <title> » (<reference>). », where the phrase names the kind (« de la tâche » for one todo, « de la todo » for the whole list, « de l'engagement », « de la proposition »…) and the reference is the item's type and slug: `todo: personal` or `todo: work`, `focus`, `état: last_scan`, `état: anniversaires`, `état: recurring`, `proposition: etat/propositions/<slug>`, `brouillon: etat/brouillons/<slug>`, `engagement: <path>`, `journal: journal/<date>`, `journal: journal/<week>-hebdo`, `page: <path>`, `dossier: <path>/`. On a birthday, the prompt also asks for a message and a gift idea.

## Screens

No screen explains its interface: only data, one- or two-word labels and icons. An empty list shows a faint icon.

- **Aujourd'hui** (tab « Jour »): on « Aujourd'hui », nothing scrolls at 375 by 812; on « Semaine », the seven rows of the rail make the screen scroll, which the operator accepted on 2026-12-14. Header: the `place` of the day plan in small muted text, the long date as title (« Lundi 7 décembre »), and the settings icon on the right, the only door to Réglages. Then « Prochaine réunion qui compte »: the first meeting of the plan, by start, whose `matters` is true and that starts after now, with its time as written in `debut` (« 14:00 ») in the mono face, its title, and « +N autres réunions aujourd'hui » where N is the plan's meetings minus one (absent at 0). With a `prepPage` the card is one in-app link to that page, with a chevron; without one it is not a link. With a plan but no such meeting left, « Plus de réunion qui compte aujourd'hui »; without a plan, « Talos n'a pas encore préparé ta journée ». Then a toggle « Aujourd'hui » and « Semaine », on « Aujourd'hui » at every visit. « Aujourd'hui » shows « Tes N todos du jour » and the personal todos of `todoIds`, in order, three at most, an unknown id skipped, on the meander line with the rings of their due day, each checkable and wearing « prêt » when it has a ready step; « Pas de todo choisie pour aujourd'hui » when no id matches, « Talos n'a pas encore choisi tes todos du jour » without a plan. « Semaine » shows the score « 4/5 », the verdict in words (« Semaine légère », « normale », « chargée »), then on one muted line the advice and « N échéances » joined by « · », each part hidden when missing, then seven rows, one per day, on the meander line: a ring station outlined in the colour of the load, today's ring and stretch of line in terracotta; the short day (« lun. 14 ») and the meeting hours (« 5 h 30 », « libre » at 0); a track whose solid part is the meeting hours over 8 (full from 8 hours) and whose hatched part is the hours to confirm over 8; the evening's title or « Soirée libre », with « ton bloc » (dashed) or « avec d'autres » (solid) when `eveningKind` is known, « +1 h 30 à confirmer » when there are hours to confirm, and « sport : … » when one is proposed. A tap on a row opens a sheet with the long day, the meeting hours, « N à confirmer » when above 0, « Soirée : … » or « libre » with its tag and a neutral dot, and « Sport : … » or « repos ». Without a week, « Pas encore de semaine calculée ». Last, « Focus de la semaine »: eight focus items at most, in rank order, each a bold chip that wraps onto the next line, with the weather dot of the topic whose title matches its own once both are folded (a neutral dot without one), its border dashed from the fourth item on; the weather words (« avance sans toi », « à pousser », « bloqué ») are in the chip's accessible name and the sheet, not on screen; a tap opening a sheet with the topic's reason and its open todos of both lists; « Pas de focus cette semaine » without one. The focus is read only. Each block loads and fails on its own.
- **Todo** (`/todos`, one tab for both lists): the title, a toggle « Par moment » and « Par sujet », on « Par moment » at every visit, one merged list of `todo.md` and `todo-taff.md` (a work todo wears « taff », every row acts on its own list) that alone scrolls, and the quick add docked above the tab bar, which always writes to `todo.md`. Rows keep their gestures: check, swipe right to check or uncheck, swipe left to delete (both toasts offer « Annuler »; undoing a deletion puts the line back where it was), tap the text to open the detail, long press for the action sheet. « Par moment » groups the todos under « Aujourd'hui » (due today or earlier, overdue first, with « en retard · <short day> » in the danger colour), « Cette semaine » (up to the Sunday of the current week, Europe/Paris), « Plus tard » and « Sans date », each with its count of open todos and hidden when empty; under a todo, its topic's title in small muted text. « Par sujet » makes one group per topic of the `sujets` state, in its order, headed by its weather dot, title and reason: its todos, then the open awaited commitments it lists (a dashed station, « en attente · <short day> », a tap opens the commitment), or « Rien d'ouvert »; a last group « Sans sujet » holds every other todo and every awaited commitment no topic lists. Without the state, « Sans sujet » alone, under « Talos n'a pas encore rangé tes sujets ». A done todo shows only on the day it was done, struck through. A todo with a ready step wears « prêt », then a line with its recap and an icon « Ouvrir la démarche » that opens `pret_lien` in a new tab without checking or opening the todo. When one list fails to load, the other still shows and the failed one offers a retry. `/todos?list=…` opens the same screen. `/work-todos` redirects to `/todos`. The detail of a `todo-taff.md` todo stays at `/work-todos/:id`, lights the Todo tab, and its back arrow returns to the screen it was opened from.
- **Détail d'une todo** (`/todos/:id`): the todo with check, edit and delete, then its `src` (a repository page rendered, a link, or the identifier as written), then its commitment rendered with the commitment's `sources`, each page folded until tapped.
- **Détail d'un engagement** (`/commitments/<path>`): the commitment rendered and its `sources`, as above, then « Supprimer », which asks « Supprimer cet engagement ? » with « Supprimer » and « Annuler » before `DELETE /commitments/<path>` and goes back.
- **Engagements** (from « Ailleurs dans Talos »): the open commitments, filtered by direction, with a back link to the day. The action sheet of a commitment, here and in « Par sujet », offers « Ouvrir » and « Supprimer »; « Supprimer » opens a second sheet titled « Supprimer cet engagement ? » whose single action, without « Discuter », is « Supprimer », which deletes it; closing it cancels. A deletion takes the commitment off the lists at once, refetches the counts of the day and says « Engagement supprimé »; a failure puts it back with an error toast.
- **Relations** (from « Ailleurs dans Talos »): the coming birthdays (relative day, age when known). A tap opens the person's page.
- **Brouillons** (from « Ailleurs dans Talos »): the ready drafts, newest first, then the sent and abandoned ones folded under « Historique ». Each row shows the channel icon, the recipients, the subject and the start of the text. A tap opens the whole text with « Copier », « Ouvrir » when there is a link, and « Envoyé » and « Abandonner » on a ready draft; the toast carries « Annuler ».
- **Historique** (from « Ailleurs dans Talos »): the past briefs and the weekly reviews, two filters, newest first, each read as rendered markdown.
- **Tâches récurrentes** (`/recurring`, from « Ailleurs dans Talos », with a back link to the day): the tasks Talos redoes at a fixed cadence. The head counts them and the due ones (« 13 tâches · 2 dues », the due count in the alert colour when it is not zero). One row per task, due ones first, then the soonest next run: a state dot (filled in the alert colour and labelled « due », or hollow and labelled « à jour »), the title, then the cadence and the last and next run as short days (« jamais » for a task that never ran). A tap unfolds what the task does and the routine that runs it. Read only.
- **Talos propose** (tab « Décider »; the tabs read Jour, Todo, Décider, Mémoire, then the « Parler à Talos » link; with a badge of the pending count, mirrored on the installed app icon through the Badging API where it exists): a toggle « Propositions », « Apprentissages » and « Brouillons », each count on a second line,, on « Propositions » at every visit except at `/learnings`, and one list that scrolls. Learnings (category `apprentissage`) are not listed here. A proposal card shows its label line (« Apprentissage » for an `AAAA-MM-JJ-appris-…` slug, else its category, plus « · N choix » with options), its title and two lines of its reason, for the pending proposals only, under the same rule as the counter (`proposee` and not past `expire`). A tap accepts a card without options and opens `/proposals/<slug>` for one with options; a swipe left past 80 px refuses any card; a long press opens the action sheet, whose last action « Ouvrir » opens `/proposals/<slug>`. Expired ones fold under « Expirées » without buttons; decided ones under « Historique », where one not yet `faite` shows « Revenir sur ma décision ». A decision takes the card off at once, and its toast names it (« Acceptée : <titre> ») and carries « Annuler » for six seconds, which does the same. « Brouillons » lists the drafts `pret`, newest first, each with « Ouvrir » and « Supprimer », which asks « Supprimer ici ? Le brouillon Gmail ou Slack reste. » before `DELETE /drafts/<slug>`.
- **Focus** (`/focus`, opened by the Sunday notification and the « Focus de la semaine » label of « Jour »): « Garde trois sujets », the current focus first, kept in its order, then the candidates of `GET /focus/candidates` it does not already hold (titles compared folded); a tap keeps one and shows its rank, a tap on a kept one releases it, eight at most, a kept one shows its horizon in a date field. « Ton propre sujet » and « Ajouter » append a title of Hugo's own, kept; an empty title, a duplicate or one breaking the focus title rule leaves « Ajouter » disabled. Past three kept, the count turns to the alert colour and « N sujets : au-delà de 3, ta semaine se disperse. » shows above the button. When a read fails, the screen stays with a retry notice, kept items and own titles survive the retry, and « Valider le focus » stays disabled until the current focus is known. « Valider le focus », enabled from one kept, sends `PUT /focus` with the kept items in rank order, each with its `topic`, then opens « Jour ».
- **Apprentissages** (the view « Apprentissages » of « Décider », opened at `/learnings` by the line « N apprentissages à trancher » under the header of « Jour », shown only when N is above zero, and by the Sunday notification; `/learnings` lights the « Décider » tab): the pending learnings, newest first, then the decided ones folded under « N tranchés ». A row shows the destination's label, without a colour, (« Contrôle », « Skill », « Règle », « Exemple », « Sans suite »), the short day, the fix in one line, two lines of what happened and in terracotta what accepting changes (« → Ajoute un contrôle à scripts/curseurs.py », « → Modifie le skill creneaux »). A tap opens a sheet with what happened in full, the branch and commit, the diff coloured line by line (react-diff-view), a box « Ensuite » saying what accepting and refusing do, and Refuser, Accepter and Commenter while it is pending; once decided, its status, its decision lines and « Revenir sur ma décision ». A long press opens the action sheet: « Discuter », Accepter and Refuser while pending, Ouvrir. A decision closes the sheet, takes the row off at once and lowers the counts of the toggle and of « Jour ».
- **Une proposition** (`/proposals/<slug>`, where `<slug>` is the file name without `etat/propositions/` and `.md`, such as `/proposals/2026-11-11-faits`): the card of that one proposal with the reason, the draft, and Accept, Refuse, Comment while it is pending (one button per option instead of Accept when it lists « Options »); once decided, its status and decision lines with « Revenir sur ma décision »; « Proposition introuvable » when no file has that name. This is the `url` a push notification about a proposal carries, so one tap opens the card and a second decides.
- **Second brain** (tab « Mémoire »): « En retard · N » above the search, folded until tapped and hidden when N is zero or the state is not loaded, where N is `lateCount` and the rows are the late pages of the state, most late first (title, kind, the name of its closeness level when it has one, « Résumé du <short day> »; a tap opens the page); then search, the « Graphe » and « Index » tiles, and « Ailleurs dans Talos »: six tiles on two columns, each an in-app link with the count line its old index tile had, absent while its data is pending or failed and muted at zero: « Engagements » (« N attendus · M dus », `commitmentCounts`), « Brouillons » (« N prêts », `readyDraftCount`), « Récurrentes » (« N en retard », from `GET /recurring-tasks`), « Relations », « Lancements » and « Historique » without a count; a long press opens the action sheet, except on « Lancements ». Then a page rendered from markdown with clickable `[[…]]` links and incoming links. The « Graphe » (`/brain/graph?view=around|topics|week&focus=<slug>`) reads the graph at today's date in three views: « Autour de » (a centred page and its neighbours, on a ring up to 12 and in two columns beyond, with the rest of the graph faded behind, a search and a « Liste »), « Sujets » (the topics with the people linked to them) and « Semaine » (the pages and links created in the last seven days). A page of an entity shows under its title « Résumé du <short day> », the day `summarizedOn` of `GET /pages/<slug>`; when the page is among the late pages of the state the line reads « Résumé du <short day>, en retard » in the alert colour. A page whose rendering computes `## Comprend` is shown without the hand-written `## Projets liés` of its body.
- **Lancements** (`/runs`, from « Ailleurs dans Talos »): the 20 most recent routine runs, what started each (« Décision », or « Message » for a run of the former Message screen), its subject, its age, and a link « Ouvrir » to its Claude Code conversation, a plain link the owner taps. A run without an address shows no link. An empty list shows an empty state.
- **Réglages** (from the header of Aujourd'hui): first « Scan », the scan age in words (« Scan il y a 3 h », red past 24 hours or when there was none) with the number of failed sources (a tap or a long press lists them, with the age of the last Mac collection) and a « Scanner » icon that opens Claude Code with the prompt « Lance le skill scanner-sources sur toutes les sources depuis le dernier curseur et traite les décisions de la PWA. »; then registered passkeys (date added, add one, remove any but the last), « Assistants connectés » (each connected assistant with « Connecté le <date> » and « Utilisé le <date> » or « Jamais utilisé », and « Révoquer », which asks « Confirmer » or « Annuler » first; hidden when none is connected), notifications (state, test, turn off), sign out.
- **Autoriser un assistant** (`/oauth/consent`, no session needed): the page an assistant's authorization sends the browser to. It names the client, says it will read and modify the memory and start Claude Code sessions, and offers « Autoriser avec ma passkey », which asks for a fresh passkey with user verification, and « Refuser », which returns to the client with `access_denied`. A refused or cancelled passkey shows its error and fetches a new challenge.
- Every write confirms or reports its failure with a toast, one at a time, an error staying until closed.
- Installable (manifest, icons, service worker), push notifications after a user gesture (iOS requires it), readable offline on the last loaded state.

## Backups

- **Cluster snapshots.** AWS Backup takes a full snapshot of the talos DSQL cluster every day at 03:00 UTC and keeps each one 35 days, in the vault `talos-dsql-backups` (AWS managed key). The vault, the plan and the backup service role live in the `talos-cluster` stack (`DsqlClusterBackup` from `@borso/infra`); the stack outputs the vault name and the role ARN.
- **Weekly export.** Every Sunday at 02:00 UTC a Lambda calls `GET https://talos.borso.fr/api/agent/export` with the token in SSM `/talos/agent-token-build` and writes the body to `exports/<AAAA-MM-JJ>.json` in a private bucket of the `talos-prod` stack: versioned, SSE-S3, TLS only, retained when the stack is deleted, older versions expire after 90 days. The stack outputs the bucket name.
- **Restore.** A restore never overwrites the cluster: it creates a new one, which the app is then pointed at.
- **Restore drill.** `gh workflow run talos-restore-drill.yml` proves a restore works without an AWS login. It assumes `ProdDeployRole` and invokes the `talos-restore-drill` Lambda of the `talos-cluster` stack, which alone may pass the backup service role: with no completed recovery point it starts an on-demand backup, otherwise it restores the latest point to a new cluster without deletion protection. The workflow polls the jobs, checks the new cluster is `ACTIVE`, tags it `talos-restore-drill=<AAAA-MM-JJ>` and prints its ARN in the job summary. It deletes nothing: delete the drill cluster by hand.

```sh
VAULT=talos-dsql-backups
ROLE=$(aws cloudformation describe-stacks --stack-name talos-cluster --region eu-west-3 \
  --query "Stacks[0].Outputs[?contains(OutputKey,'ServiceRoleArn')].OutputValue" --output text)
POINT=$(aws backup list-recovery-points-by-backup-vault --backup-vault-name $VAULT --region eu-west-3 \
  --query 'reverse(sort_by(RecoveryPoints,&CreationDate))[0].RecoveryPointArn' --output text)
JOB=$(aws backup start-restore-job --region eu-west-3 --recovery-point-arn "$POINT" --iam-role-arn "$ROLE" \
  --metadata '{"regionalConfig":"[{\"region\":\"eu-west-3\",\"isDeletionProtectionEnabled\":false}]"}' \
  --copy-source-tags-to-restored-resource --query RestoreJobId --output text)
aws backup describe-restore-job --restore-job-id "$JOB" --region eu-west-3 \
  --query '{status:Status,cluster:CreatedResourceArn}'
```
