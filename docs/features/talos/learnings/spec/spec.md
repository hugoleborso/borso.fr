# The owner sees each learning Talos drew from a friction, and accepts or refuses it on one screen

Talos turns each mistake the owner corrects (a friction) into a fix: a diff of a skill, a rule or a script, on a branch of the talos repository. Today these fixes reach the PWA as one weekly grouped proposal that expires after 7 days. The owner never saw one, and six expired in a row. He wants to see them and decide them in the PWA, one at a time.

## S0. The proposals Talos writes today are invisible (defect)

Measured on 2026-12-20 with `query_memory_sql`: 31 of the 38 rows of `memory_proposal`, every row created since 2026-10-15, carry `category`, `status`, `title`, `priority`, `created_on` and `expires_on` in their columns and only extras (`branche`, `commit`, `sources`, `statut`) in `attributes`. The API renders a proposal page from `attributes` and `body` alone, so the page has no `type: proposition`, `parseProposal` returns `null`, and the proposal appears on no screen. The pending weekly learnings proposal of 2026-12-13 is one of them.

- S0.1 A proposal page is rendered from its columns first: `type: proposition`, `categorie`, `statut`, `titre`, `priorite`, `cree`, `expire` when set, then the other attributes. A column wins over an attribute of the same key.
- S0.2 The same rendering serves the proposal list, the decision and its cancellation, and the page read by slug.
- S0.3 A regression test feeds a row shaped like the 2026-12-13 one (columns set, `attributes` holding only `branche` and `commit`, a body with a fenced diff) and asserts the API lists it as a pending proposal.

## Data shape

One learning is one `memory_proposal` row, written by Talos with `proposal.upsert`. No table, column or memory verb changes.

- `category`: `apprentissage`.
- `title`: the fix in one line.
- `attributes`: `destination`, one of `controle`, `skill`, `regle`, `exemple`, `sans-suite`; `branche`, the branch of the talos repository; `commit`, its short hash.
- `body`: `## Pourquoi` holds what happened, in the owner's words. `## Diff` holds one fenced code block, the diff of the fix.
- `expires_on` is ignored for this category.
- `Proposal` gains `learning?: { destination, branch, commit, diff }`, set when the category is `apprentissage`. `diff` is the content of the first fenced block of `## Diff`, or the section text without a fence. A missing value is `''`.
- `GET /api/today` gains `pendingLearningCount`. `pendingProposalCount` no longer counts learnings.

## S1. A learning never expires

- S1.1 A pending learning stays pending whatever its `expires_on`. A test holds it.
- S1.2 Other categories expire as before.

## S2. « Apprentissages », a view of the « Décider » tab, at `/learnings`

- S2.1 The « Décider » toggle shows three labels, « Propositions », « Apprentissages » and « Brouillons », each with its count on a second line, so the three fit at 375 px at one height (the one-line « Apprentissages · N » of the mockup does not fit). `/learnings` opens the tab on « Apprentissages » and lights the « Décider » tab. The list is the only part that scrolls. The page itself does not scroll at 375 × 667.
- S2.2 One row per pending learning, newest first: the label of its destination, without a colour, because red, green and orange already mean overdue and weather in talos, its date, the fix in one line, what happened, cut after two lines, and in terracotta what accepting it changes: « → Ajoute un contrôle à <file> », « → Modifie le skill <name> », « → Ajoute une règle à <file> », « → Ajoute un exemple à <file> », « → Aucun changement » for `sans-suite`. The verb comes from the destination, the file from the first `+++ b/` line of the diff, a skill's name from its `skills/<name>/` folder. Without a changed file the line is absent. Decided learnings fold under « N tranchés », newest first, each with its status.
- S2.3 A tap on a row opens a sheet over the list: what happened in full, the fix, the branch and the commit, the diff rendered by react-diff-view ([ADR-2026-12-20T1801](../../../../adr/2026-12-20T1801-talos-renders-diffs-with-react-diff-view.md)), each file under its path, removed lines on `danger-soft`, added lines on `success-soft`, long lines wrapped, the raw text when it does not parse, the whole scrolling on its own, a box « Ensuite » with two lines, « Si tu acceptes, Talos fusionne la branche dans main : le correctif s'applique dès sa prochaine session. » and « Si tu refuses, rien n'est fusionné et Talos supprime la branche. », and Refuser, Accepter and Commenter. The owner chose direction A of the mockups and this box on 2026-12-20.
- S2.4 A long press on a row opens the action sheet of every item of data: « Discuter » first, which opens Claude Code on `proposition: etat/propositions/<slug>`, then Accepter and Refuser on a pending learning, then Ouvrir.
- S2.5 Accepter and Refuser call `POST /api/proposals/:slug/decision`, as a proposal does. Accepting fires the Talos routine with `proposition: <slug>` so Talos merges the branch. Refusing fires nothing; the next run deletes the branch. The sheet closes and the row leaves the pending list.
- S2.6 The sheet of a decided learning shows its status, its decision lines and « Revenir sur ma décision ».
- S2.7 With nothing to decide, the view says so in one line.
- S2.8 The « Propositions » view no longer lists learnings, so each appears in one place.

## S3. The home shows how many wait

- S3.1 When at least one learning is pending, « Jour » shows one line under its header: a terracotta dot and « N apprentissages à trancher », a link to `/learnings`.
- S3.2 With none pending, or before the count loads, the line is absent.
- S3.3 Deciding a learning lowers the count at once, and an undo raises it back.

## S4. Talos learns the format

- S4.1 `CONTRAT.md` documents the `apprentissage` category, its attributes and sections, the stable route `/learnings` for the Sunday notification, and that Talos never sets a learning to `expiree`.
- S4.2 `VOCABULARY.md` names the term.
- S4.3 The seeds carry fictional learnings, so the local server shows the screen.

## Out of scope

- Moving the existing weekly grouped proposals to one row per friction. Talos does it, as the PR's « Côté talos » section asks.
- Merging the branch. Talos does it after the routine fires.
