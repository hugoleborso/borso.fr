# Runners register, pay and follow the 2027 edition on one site

> ⚠️ Missing Tech-lead discussion
> ⚠️ Missing Developer discussion

## Perspectives confronted

- [x] **Client / business**
  - The event is independent, run by private individuals with no association (operator, 2026-12-11).
  - Runners enter solo or as a relay team (operator, 2026-12-11).
  - A signed waiver is wanted, and the PPS is probably not (operator, 2026-12-11). Q.O.D. row 4 holds the legal finding.
- [x] **Product** — answers so far, all from the operator:
  - payment by bank transfer or Wero, made easy (2026-12-11);
  - passage points along the loop in 2027, flexible per edition, with the capture method decided in another session (2026-12-11);
  - a WhatsApp group link for registered runners, and an admin-set bib price (2026-12-11).
- [ ] **Tech-lead** — sign-in, the shotgun on DSQL and push are drafted as options in Q.O.D. but not yet answered.
- [ ] **Developer** — the records table awaits the operator's answers.
- [x] **Designer**
  - The operator approved the "Maquettes site 3L 2027" canvas ("Top c'est parfait", 2026-12-11).
  - It holds the topo look, the mobile and desktop screens, and the night mode.

## Why

- **Who it is for.** Last Loop Lépin is a backyard ultra at Lépin-le-Lac on 1–2 May 2027, with 50 bibs.
- **Today the site only shows the race.**
  - The organisers add each runner by hand, with a typed bib (`runner.controller.ts:44-57`).
  - Runners have no account.
  - Registration, payment and contact happen outside the site.
  - Anyone on the public page can punch any runner, because self-punch has no sign-in and no position check (`self-punch.controller.ts:19`, `SelfPunchModal.tsx:154`).
- **After this change, one site carries the whole season:**
  - a runner signs in with Google, wins a bib in the shotgun, pays, signs the waiver and joins the WhatsApp group;
  - on race day, family follows chosen runners on the map and gets an alert at each passage;
  - organisers run all of it from the admin.

**Output metric** (measured by hand after the shotgun): all 50 bibs are confirmed and paid, and the organisers registered no runner by hand.

**Input metrics:**
- the share of shotgun winners whose bib is confirmed before their payment deadline;
- median time from a won seat to a confirmed bib;
- zero self-punches by an account other than the runner or an organiser;
- the push alert for a followed runner arrives at most 30 seconds after the passage is recorded. 30 s is a target to confirm, not a measurement.

**Gemba (2026 edition).**
- The organisers collected entries outside the site and keyed in every runner.
- Spectators could only refresh the standings.
- Measured by the inventory of `apps/last-loop-lepin` on 2026-12-11.

## Result

- **The interface is the Design canvas "Maquettes site 3L 2027".**
  - Link: https://claude.ai/artifact/NAHvkdxnmCgGxzgG7YJi6r
  - It is public: anyone with the link can open it.
- Mobile screens at 390 px:
  - Accueil (shotgun card with countdown, map);
  - Créer un compte, Shotgun, Paiement, Confirmation, Mon compte;
  - Live carte, coureurs, fil and suivre;
  - Pointage;
  - Fiche coureur, with DNF and DNS versions;
  - Archives;
  - Admin grille, clavier and config;
  - 404.
- Desktop screens: Accueil, Live and Compte.
- Night versions: Accueil, Live, Fiche and Live desktop.
- **The Paiement screen changes.** It shows the transfer details, not a card form (Q.O.D. row 1).
- The site moves from today's fixed dark palette (`styles/tokens.css:10-12`) to the canvas's day palette, with night mode at sunset.

## Use cases / edge cases

```
Runner:     sign in (Google) ─► shotgun opens ─► click ─► seat won ─► pay (transfer) ─► waiver ─► confirmed
                                         └─► rank > seats ─► waitlist ─► seat freed ─► seat won ─► …
Organiser:  config (date, seats, price, GPX, stations, WhatsApp) ─► mark paid ─► race day: punches, DNF
Spectator:  live ─► follow runner ─► push at each passage and finish
```

**Happy path**
1. Camille opens the site before the shotgun.
   - She sees the opening date and a countdown.
   - She taps "M'alerter" to get a push when it opens.
2. She signs in with Google and fills in her profile:
   - name;
   - date of birth;
   - emergency contact;
   - solo or relay, and for a relay, the team.
3. At opening time "Mon dossard" becomes active.
   - Her click records a request with the server time.
   - Her rank decides whether she holds a seat or is on the waitlist.
4. With a seat, she sees how to pay:
   - the amount;
   - the IBAN, with a copy button;
   - her personal reference (`3L-<code>`), with a copy button;
   - the Wero number or link;
   - her payment deadline.
5. She signs the waiver: she ticks it, and the site keeps the text version and the time.
6. An organiser sees the transfer, taps "Payé" in the admin, and her bib is confirmed.
   - She gets a push and the confirmation screen.
   - It shows the WhatsApp group link and a calendar file.
7. **Race day.** Each passage at a station and each loop finish is recorded.
   - The live map, the list and the feed update.
   - Followers get a push.
8. The runner sheet shows loop splits, rank and status: in race, DNF on loop N, or DNS.
9. After the edition, it appears in the Archives with its top 5.

**Edge cases**
- Two clicks at the same millisecond: the order comes from the stored server timestamp, then the request id.
- A seat holder misses the payment deadline: the seat frees, the first waitlisted runner gets it, a push, and a new deadline.
- A runner withdraws:
  - after paying, an organiser refunds by hand and marks it refunded;
  - the seat goes to the waitlist.
- A relay team takes one seat. Each member signs their own waiver.
- An organiser changes the seat count after opening: winners and waitlist are recomputed, but a confirmed bib is never taken back.
- A spectator on iPhone can get push only after adding the site to the Home Screen. The site says so at the moment they tap the bell.
- Night falls during the race: the site switches palette at the edition's stored sunset (`editions.sunset_at`). The runner or spectator can force day or night.
- Stations move between editions: the organisers redraw them in config before the edition goes live.

**Error cases**
- The shotgun is not open yet: the click is refused with the opening time.
- Google sign-in fails or is cancelled: the runner stays on the account screen with the reason.
- A self-punch by someone who is neither that runner nor an organiser: refused.
- A push subscription has expired: it is deleted at the first failed send.

## Questions, Options and Decisions

| # | Question | Options | Decision (date) |
| --- | --- | --- | --- |
| 1 | How do runners pay with no association? | **Stripe Checkout:** 1.5 % + 0.25 € per standard EEA card, open to an `individual` account. **Transfer / Wero:** 0 € and manual. **HelloAsso:** associations only. Sources are in the payment research. | **Transfer / Wero, made easy.** Operator, 2026-12-11: "Par sur virement / wero, rend ça facile". The team is still thinking, so the payment sits behind one `payment method` seam, and Stripe can be added without touching the shotgun. |
| 2 | Payment deadline after a seat is won | 24 h · **72 h** · 7 days | Open. 72 h is recommended: a transfer can take a business day, and Wero is instant. |
| 3 | How does the shotgun hold under a burst on Aurora DSQL? | Lock rows with `SELECT FOR UPDATE`: DSQL takes no locks, so clicks fail at commit (AWS docs). **One insert per click, rank computed on read.** A waiting-room queue. | Recommended: one row per click with a random key and the server time. The seat holders are the first N by time, among requests not expired or withdrawn. Nothing contends on a hot row. |
| 4 | PPS, medical certificate, waiver | Waiver only · **waiver plus a per-edition PPS switch** · PPS mandatory | Open. A timed, ranked run on a public road or path must be declared (service-public R18495). The ministry puts declared events in the PPS's scope (Sénat answer, 26/03/2026). On private land only, no source requires it. Recommended: a signed waiver, the rules and the organiser's insurance notice (Cass. 1re civ. 28/01/2026), plus a per-edition switch that asks for a licence or PPS number. The site never stores a document. |
| 5 | Sign-in | **Google Identity Services, ID token checked by our API, our own session cookie** · Cognito with Google federation | Recommended: GIS. It adds the dependency `google-auth-library` (ADR) and one OAuth client. Sessions reuse the `admin_sessions` pattern. |
| 6 | Admin access | Keep the shared PIN · **an organiser role on Google accounts, with the PIN kept for punching devices** | Open: it changes how organisers sign in. |
| 7 | Relay teams | Team size, one bib or one per member, who runs which loop | Open: needs the race rules. A team takes one seat (recommended). |
| 8 | Station passages | Volunteer, QR or NFC, GPS | Capture is decided in another session (operator, 2026-12-11). This spec stores a `station passage` with a `source`, and the admin edits the station list per edition: name and km along the track. |
| 9 | Self-punch | **Only the signed-in runner for their own bib, and organisers for everyone** · keep it open | Recommended. It closes today's gap of anyone punching anyone. |
| 10 | Push | **Web Push with VAPID**, reusing the `web-push.adapter.ts` that `talos` and `pragma` already ship · email (SES) | Recommended: Web Push. A third app importing the adapter moves it into `@borso/shared` (admission rule). It needs one VAPID secret. |
| 11 | Night switch | **Stored `sunset_at` / `sunrise_at`, plus a manual toggle** · a suncalc dependency | Recommended: the stored times, already on `editions`, so no new dependency. |
| 12 | Basemaps | Esri dark (today) · **IGN WMTS Plan and Ortho, plus the topo view** | Recommended: IGN. Tiles loaded with no key (measured 200). Usage is free and unlimited (cartes.gouv.fr/cgu). The attribution text is still to read in each layer's metadata. |
| 13 | Archived runner pages | Today `/r/:slug` reads only the current edition (`RunnerProfilePage.tsx:236`) | Recommended: `/r/:edition/:slug`. Defect found, fixed here. |
| 14 | Punch correction screen | The API exists (`PUT /api/admin/punches/:id`) but has no caller | Recommended: wire it into the Corrections tab. Defect found, fixed here. |

**Out of scope:** card payment (Stripe is the next step if row 1 changes), automatic bank reconciliation, the station capture hardware, results with timing chips, a native app.

**Organiser tasks outside the site**
- Insurance and declaration. Whether the loop uses a public path decides the R331-6 declaration, which is filed 2 months ahead, so before 1 March 2027.
- How a private individual declares the entry fees for tax is unknown. Ask an accountant.

## Architectural choices

| ADR | Decision | What it constrains downstream |
|---|---|---|
| to write | Google sign-in with `google-auth-library` (row 5) | User key is Google `sub`; one OAuth client id per stage; consent screen on borso.fr |
| to write | Web Push moves to `@borso/shared` (row 10) | `talos`, `pragma`, `last-loop-lepin` import one adapter; VAPID secret per app |
| to write | Payment method seam with transfer first (row 1) | Shotgun and bib status never read provider fields directly |

## Changes

### Types / domain model
```ts
type RegistrationKind = 'solo' | 'relay';
type SeatStatus = 'waitlisted' | 'holding' | 'confirmed' | 'expired' | 'withdrawn' | 'refunded';
interface ShotgunRequest { id: string; editionSlug: string; accountId: string; teamId: string | null; requestedAt: string } // rank = order by requestedAt, id
interface PaymentInstructions { amountCents: number; iban: string; reference: string; weroHandle: string | null; deadline: string }
interface WaiverAcceptance { accountId: string; editionSlug: string; textVersion: string; textSha256: string; acceptedAt: string }
interface StationPassage { editionSlug: string; runnerSlug: string; stationId: string; loopIndex: number; passedAt: string; source: 'volunteer' | 'qr' | 'nfc' | 'gps' | 'admin' }
// Edition config adds: shotgunOpensAt, seats (default 50), priceCents (empty until set), whatsappUrl, stations[]
```

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| accounts | own record (Google `sub`, email, name, birth date, emergency contact) | Créer un compte | awaiting |
| teams | own record | Créer un compte (relay) | awaiting |
| shotgun_requests | own record | Shotgun ("Mon dossard") | awaiting |
| payments | part of shotgun_requests or own record | Paiement, Admin "Payé" | awaiting |
| waiver_acceptances | part of accounts or own record | Paiement / Confirmation | awaiting |
| stations | part of editions | Admin config | awaiting |
| station_passages | own record | passage capture, Admin | awaiting |
| follows, push_subscriptions | own records | Live suivre, bell, "M'alerter" | awaiting |

### Test strategy
- **Unit tests at 100 %** on the pure cores:
  - shotgun ranking and seat assignment, including deadlines, withdrawals and seat-count changes;
  - payment reference generation;
  - the night switch;
  - station passage ordering;
  - who may self-punch.
- **Visual validation** drives every happy-path step and edge case above on the seeded local app, at 375 px and on desktop, in day and night.
- **Technical validation** checks the diff against this spec.
- **Burst test:** a script fires 500 concurrent shotgun clicks at a preview. Exactly `seats` holders come out, and no request fails with 40001.

## Production strategy

### Analytics
- **Input metrics, as events:**
  - `shotgun_request_created`, `seat_won`, `seat_expired`;
  - `bib_confirmed`, with the time from seat won to confirmation;
  - `self_punch_refused`;
  - `push_sent` and `push_failed`, with delay from passage to send.
- **Output metric:** after the shotgun, the organisers count confirmed bibs against runners keyed by hand (target 0 keyed by hand).

### Zero-defect strategy
- Sentry tags on:
  - `shotgun` (commit conflict, request refused);
  - `payment` (a reference matching no seat);
  - `push` (send failure rate above 10 % over 10 min);
  - `auth` (token check failure).
- Alert on any 5xx during the 10 minutes after `shotgunOpensAt`.
