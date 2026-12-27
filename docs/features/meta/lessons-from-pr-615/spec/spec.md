# The server names the current edition, and an unread number is never drawn

## Who it is for

The organisers of Last Loop, who saw last year's race after pressing « Démarrer ». Whoever opens Banana Rush or Mois des darons on a slow network, and reads a zero or a « none » nobody had read. The next maintainer inherits one place that picks the current edition, and one lint rule for every site.

## Behaviours

### Last Loop

- **K1** The server alone picks the current edition. Creating, changing, starting, finishing, reopening and deleting an edition each answer with `currentEdition`, and the page shows that answer, whatever list it read earlier. A creation sent from « Nouvelle édition » while an edition exists leaves that tab open, and « Édition en cours » holds the answer.
- **K2** While the server has not answered, the button pressed says that it is working and the edition stays on the screen. Before, a finished race and a deleted edition left the screen before the answer.
- **K3** A refused write leaves the edition and what was typed on the screen, says why, and reads the edition again. When another organiser makes the first edition, the creation form that was open stays open, under « Nouvelle édition », typed in or not.
- **K4** Deleting an edition deletes its passages with its runners, bibs and punches, a passage recorded at the same instant included. Its registrations and its settings stay, because a registration may be paid.
- **K12** An edition goes from setup to live to finished, and back to setup. A start pressed on an old page once the race is finished is refused with « Changé entre-temps : Statut. », and the page shows the edition the server names the current one.
- **K5** A race fixture of the test seed starts from no edition at all. `top-with-dnf-candidates` is two minutes into its second loop at every time of the hour.

- **K13** The name of a started or finished edition stays inside its card, whatever its 120 letters.

### Every site

- **K6** `borso/no-default-on-unread-data` runs on every site, not on Pragma's alone. An empty text passes, because it draws nothing. Each exception says on its line why the default states nothing.

### Banana Rush

- **K7** The recap of the rounds says « Ça charge… » until the rounds are read, and « Aucun tour n'a été joué. » only once they are. When they cannot be read, for want of a network included, it says so.

### Mois des darons

- **K8** The countdown shows no number of ready tasks until the tasks are read.
- **K9** The alerts switch cannot be pressed until the phone knows whether alerts are on.

### Tools

- **K11** `scripts/browser/screens.ts` names each control partly hidden by something else, on the sizes a screen must fit.

## Decided alone

- K2 drops the optimistic write of two actions, each behind a confirmation. The client cannot name the row the server will return, which is the case where `docs/standards/06-data-fetching.md` asks for a pessimistic write.
- K12 was found by the review of this sweep. Without it, an old page made a finished race live again and told nobody.
- The list of editions as the one source was rejected. It weighs 68,785 bytes compressed in production against 25,220 for the current edition (measured on 2026-12-27), on phones in the mountains, and it grows each year.

## Out of scope

- What happens to the paid registrations of a deleted edition. They stay under its slug, as before.
- The punch screen of Last Loop, which the operator finds too crowded. It is a new layout, so it needs his go.
- The failures of the organiser page. Each panel still hands its own to the page through `onFailureChange`.
