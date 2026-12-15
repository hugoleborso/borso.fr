# Runners register, pay and follow the 2027 edition on one site

Approved by the operator on 2026-12-11: "ok go pour le plan, enchaine jusqu'à la PR".

## Perspectives confronted

- [x] **Client / business**
  - The event is independent, run by private individuals with no association (operator, 2026-12-11).
  - Runners enter solo or as a relay team (operator, 2026-12-11).
  - A signed waiver is wanted, and the PPS is probably not (operator, 2026-12-11). Q.O.D. row 4 holds the legal finding.
- [x] **Product** — answers so far, all from the operator:
  - payment by bank transfer or Wero, made easy (2026-12-11);
  - passage points along the loop in 2027, flexible per edition, with the capture method decided in another session (2026-12-11);
  - a WhatsApp group link for registered runners, and an admin-set bib price (2026-12-11).
- [x] **Tech-lead** — the operator chose direct Google sign-in and Web Push (2026-12-11). The shotgun shape on DSQL has no visible effect, so the session took it from the AWS concurrency docs.
- [x] **Developer** — the operator approved the records split (2026-12-11).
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
- The site moves from today's fixed dark palette (`styles/tokens.css:10-12`) to the canvas's day palette, with the night palette when the device's system theme is dark.

## Use cases / edge cases

```
Runner:     shotgun opens ─► click (no account) ─► sign in (Google) within 10 min ─► seat won ─► pay (transfer) ─► waiver ─► confirmed
                                         └─► rank > seats ─► waitlist ─► seat freed ─► seat won ─► …
Organiser:  config (date, seats, price, GPX, stations, WhatsApp) ─► mark paid ─► race day: punches, DNF
Spectator:  live ─► follow runner ─► push at each passage and finish
```

**Happy path**
1. Camille opens the site before the shotgun.
   - She sees the opening date and a countdown.
   - She taps "M'alerter" to get a push when it opens.
2. At opening time "Mon dossard" becomes active, with no account needed.
   - She picks solo or relay, and for a relay, the team name.
   - Her click records a request with the server time, tied to this browser.
   - Her rank decides whether she holds a seat or is on the waitlist, from that click.
3. The page then asks her to sign in with Google. Signing in moves the click to her account, and she fills in her profile:
   - name;
   - date of birth;
   - emergency contact.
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
8. The runner sheet shows loop splits, rank and status: in race, finisher, DNF on loop N, or DNS. A runner still in the race when the race is over is a finisher.
9. After the edition, it appears in the Archives with its top 5.

**Edge cases**
- Two clicks at the same millisecond: the order comes from the stored server timestamp, then the request id.
- A click with no sign-in within 10 minutes is lost. Its seat goes to the next in line, as when a payment deadline passes.
- One account keeps one click, its best placed: a held seat before a waitlist place, then the oldest. A paid place is always kept. A person who clicked from several tabs or devices keeps the best rank, and the other clicks are withdrawn when they sign in.
- A signed-in runner clicks as today: the click goes straight to the account.
- A runner whose place ended (payment deadline passed, withdrawn, refunded) may click again, signed in or not. The new click ranks from its own time and keeps the account's payment reference.
- A seat holder misses the payment deadline: the seat frees, the first waitlisted runner gets it, a push, and a new deadline.
- A runner withdraws:
  - after paying, an organiser refunds by hand and marks it refunded;
  - the seat goes to the waitlist.
- A relay team is complete only with exactly `relayTeamSize` members who each signed. It takes one relay seat, from its own quota, and appears in its own ranking. Each member signs their own waiver.
- An organiser changes the seat count after opening: winners and waitlist are recomputed, but a confirmed bib is never taken back.
- A spectator on iPhone can get push only after adding the site to the Home Screen. The site says so at the moment they tap the bell.
- The device switches to dark mode: the site follows its system theme live, with no toggle of its own.
- Stations move between editions: the organisers redraw them in config before the edition goes live.

**Error cases**
- The shotgun is not open yet: the click is refused with the opening time.
- The browser that clicked is not the one that signs in (cleared storage, another device): the click cannot be claimed and is lost after 10 minutes.
- Google sign-in fails or is cancelled: the runner stays on the account screen with the reason.
- A self-punch by someone who is neither that runner nor an organiser: refused.
- A push subscription has expired: it is deleted at the first failed send.

## Questions, Options and Decisions

| # | Question | Options | Decision (date) |
| --- | --- | --- | --- |
| 1 | How do runners pay with no association? | **Stripe Checkout:** 1.5 % + 0.25 € per standard EEA card, open to an `individual` account. **Transfer / Wero:** 0 € and manual. **HelloAsso:** associations only. Sources are in the payment research. | **Transfer / Wero, made easy.** Operator, 2026-12-11: "Par sur virement / wero, rend ça facile". The team is still thinking, so the payment sits behind one `payment method` seam, and Stripe can be added without touching the shotgun. |
| 2 | Payment deadline after a seat is won | 24 h · **72 h** · 7 days | **72 h** (operator, 2026-12-11). A push reminder goes out 24 h before the end. With no payment marked by an organiser, the seat passes to the first runner on the waitlist, who gets 72 h in turn. |
| 3 | How does the shotgun hold under a burst on Aurora DSQL? | Lock rows with `SELECT FOR UPDATE`: DSQL takes no locks, so clicks fail at commit (AWS docs). **One insert per click, rank computed on read.** A waiting-room queue. | **One insert per click, rank on read** (session, 2026-12-11: no visible difference, so not an operator call). Each click is one row with a random key and the server time. The seat holders are the first N by time, among requests not expired or withdrawn. Nothing contends on a hot row. |
| 4 | PPS, medical certificate, waiver | Waiver only · **waiver plus a per-edition PPS switch** · PPS mandatory | **Waiver plus a per-edition PPS switch** (operator, 2026-12-11). The runner ticks a waiver covering the rules, the risks and the organiser's insurance notice (Cass. 1re civ. 28/01/2026). An admin switch, off by default, makes a licence or PPS number mandatory. The site never stores a document. Legal ground: a timed, ranked run on a public road or path must be declared (service-public R18495), and the ministry puts declared events in the PPS's scope (Sénat answer, 26/03/2026). |
| 5 | Sign-in | **Google Identity Services, ID token checked by our API, our own session cookie** · Cognito with Google federation | **Google Identity Services, direct** (operator, 2026-12-11). Our API checks the Google ID token (`aud`, `iss`, `exp`; the user key is `sub`) and sets its own session cookie, reusing the `admin_sessions` pattern. It adds `google-auth-library` (ADR) and one OAuth client per stage. Extended by row 38 (2026-12-15), which adds email and password accounts. |
| 6 | Admin access | Keep the shared PIN · **an organiser role on Google accounts, with the PIN kept for punching devices** | **All Google** (operator, 2026-12-11). The shared PIN goes: the PIN form, `admin_credentials` and `auth_attempts` are removed. The config holds the organisers' Google emails. Every volunteer who punches signs in with a Google account added as an organiser. Admin actions record who did them. |
| 7 | Relay teams | Team size, one bib or one per member, who runs which loop | **Separate relay quota.** Operator, 2026-12-11. One click takes one relay seat for the team, and the team carries one bib. Members join through a link and each signs a waiver. The admin sets solo seats and relay seats apart, and the live shows a separate relay ranking. **Fixed team size** (operator, 2026-12-11): every team has exactly the size the admin sets per edition. Any member may run a given loop, one runner per loop, and the punch records who ran it. |
| 15 | What does a relay team pay? | Bib price once · bib price times team size · a separate relay price | **A separate team price, set by the organisers per edition** (operator, 2026-12-11, replacing "bib price once" from earlier the same day). The team pays it once, with the team's reference. |
| 16 | When is a relay bib confirmed? | Payment alone, completeness shown · payment and a complete signed team | **Payment alone** (session, 2026-12-11; the operator asked for no more questions). An organiser holding the money is never refused. The admin and the team page show "3/4 signed" until every member has signed. |
| 17 | Who writes the waiver and rules text? | The implementer drafts it · the organisers supply it before merge | **The implementer drafts a French text** (session, 2026-12-11). It is served as a page, not a PDF, so the stored hash matches what the runner read. The organisers correct it in the pull request. |
| 18 | Can an organiser refund or withdraw a runner who has already raced? | Yes, the punches go with the runner · No, the race is corrected first | **No** (session, 2026-12-11, found by technical validation). A runner with a loop punch, a station passage or a recorded did-not-finish keeps the bib. The admin answers "runner has raced" and points to the Corrections tab. This keeps every punch attached to a runner. |
| 19 | When does the live race read finished? | When one runner is left · when nobody can still beat the last one standing | **When the field is decided** (session, 2026-12-12, found by visual validation). Nobody is in race, or the last one standing has completed more loops than every rival. A lone entrant never ends the race before `endsAt`. |
| 21 | Is there a finisher status? | No, a runner reads in race after the end · **finisher** | **Finisher** (operator, 2026-12-12: "Prévois un statut finisher (le top 4 2026)"). A runner still in the race when the race is over is a finisher: every runner left at `endsAt`, as the four who completed loop 15 in 2026, or the last one standing when the field is decided (row 19). Derived on read, no stored column. |
| 22 | Which admin tab opens first? | Pointage always · **Shotgun while the shotgun runs** | **Shotgun first while the edition is in setup, Pointage first once it is live or finished** (operator, 2026-12-12: "l'admin s'ouvre sur la gestion du shotgun d'abord si le shotgun n'est pas fini"; the session reads "not finished" as the registration period before the race starts). |
| 23 | Explanation sentences on screens | Keep short help sentences · **none** | **None, ever** (operator, 2026-12-12: "on veut jamais de phrase d'explication c'est toujours mal venu"). Screens carry labels, figures and actions. Legal text, errors and confirmations stay. |
| 24 | Where does prod read the first organiser? | `cdk.json` context · **a GitHub repository variable** | **The repository variable `LAST_LOOP_LEPIN_ORGANISER_EMAILS`** (operator, 2026-12-12, who named his own address as the only first organiser). No email is written in a tracked file. Later organisers are added from Admin config. |
| 25 | Will the seat count change after opening? | — | **No** (operator, 2026-12-12). The handover's seat-count race (technical validation, E03) stays covered by the next sweep and needs no more work. |
| 26 | Does prod need the Google client to deploy? | Refuse to synthesize · **deploy with no Google button** | **Deploy without it** (operator, 2026-12-13). With no client id the Google button is hidden and nobody can sign in until it is set. |
| 27 | Must a runner have an account before the shotgun click? | Sign in first · **click first, sign in after** | **Click first, sign in after** (operator, 2026-12-15). The click holds its rank and its seat with no account. Signing in with Google within 10 minutes claims it, or it is lost and its seat goes to the next in line. One account keeps its best-placed click: a held seat before a waitlist place, then the oldest (session, 2026-12-15, so a relay click on the waitlist never drops a held solo seat). |
| 28 | May a runner whose place ended (payment deadline passed, withdrawn, refunded) click again? | No · **yes, at the back of the queue** | **Yes** (operator, 2026-12-15). Signed in or not, the new click ranks from its own time, so it takes no one's place. The account keeps its payment reference, so clicking again never draws a new one. A runner with a bib still cannot register again. |
| 29 | Does the site publish a privacy policy? | No · **a public page** | **A public page at `/confidentialite`, linked from a footer on every page** (operator, 2026-12-15). Google refuses to publish the sign-in OAuth client without a link to a privacy policy. The page reads the same signed out, in French and English. It lists only what the code stores, why, who sees it, where it is hosted and what is never done. It states no retention period and no contact address, because the organisers have not given them. |
| 30 | Does the bottom navigation (Course, Live, Archives, Compte) show on the admin Pointage tab? | Always · **hidden while Pointage is open** | **Hidden while Pointage is open** (operator, 2026-12-15). On a phone it covered the PUNCH button and the UNDO bar once the edition has stations. The volunteer punches on a phone, and PUNCH and UNDO must stay visible. The navigation and the space it reserves come back as soon as another admin tab or another page opens. The header and the admin tabs stay. |
| 31 | What does the Google sign-in button look like? | Google's own rendered button in a white box · **the site's secondary button** | **The site's secondary button** (operator, 2026-12-15: Google's button "is ugly and does not match the mockup"). One full-width button, 56 px high, 2 px ink border, white by day and the card colour by night, the 20 px multicolour Google "G" then "Continuer avec Google" (en "Continue with Google") in Instrument Sans 16 px, not uppercase, centred with a 12 px gap. No helper line (row 23). The sign-in still goes through Google Identity Services and the ID token (row 5), so the Google console needs no change. |
| 32 | What does a finished edition show where the race clock was? | A frozen loop and a countdown at zero · **no running loop and no countdown** | **No running loop, no countdown, no live badge** (session, 2026-12-15, after the operator read the finished 2026 edition as unfinished on the prod admin, which read "PUNCHING LOOP 5123" and "TOP IN 47'"). An edition is over once it is finished or its `endsAt` has passed. Then the admin Pointage tab shows the race-over banner with the CSV download, the live ticker drops "Next top in", the header drops the LIVE badge and the runner card drops the punch button. The admin still opens on Pointage, as row 22 says. |
| 33 | How do date and time fields look? | A date-picker library · **the native input, styled like the other fields** | **The native input** (session, 2026-12-15, after the operator found the admin date pickers ugly). It keeps the mobile pickers and the accessibility. Every date, time and date-time field takes one shared style: the bottom border, background, mono font and height of the other fields, a `color-scheme` that follows the light and dark themes, and an accent focus ring. |
| 34 | What happens to the end of an edition when the organiser moves its start? | The end stays put · **the end moves with the start and keeps the race length** | **The end moves with the start** (session, 2026-12-15, after the 2027 edition failed with a 500 in prod: the create form opens on today 06:00 to 22:00, and moving only the start to May 2027 left the end in December 2026). The end moves only while the schedule is in order, so an end typed by hand is never pushed past. An end at or before the start shows "La fin doit venir après le départ. Vérifie la date de fin." (en "The end must come after the start. Check the end date.") under the dates and blocks the submit. The API answers such a schedule with 400 and the reason `ends-before-start`, and the form shows the same line. |
| 35 | When does the Corrections tab load a runner's punches? | Every runner's on opening the tab · **only the runner whose row is open** | **Only the open runner's** (session, 2026-12-15, after prod throttled the API at 13:13 UTC: one punches request per runner, 24 at once, against a concurrency of 10). The loop count on each closed row comes from the one edition-wide list of finished loops the live page already reads. |
| 36 | How do date and time fields look, now that the native input is still ugly on Chrome? | The native input restyled · **a picker drawn by the site** | **A picker drawn by the site** (operator, 2026-12-15: "redessiner toi même les date pickers plutôt que d'utiliser ce composant natif notoirement moche"). Replaces row 33. Built on `react-aria-components`, which pragma already uses: a segmented field (day, month, year, hour, minute) typed from the keyboard, and a calendar popover. Fields keep the look of the other inputs (bottom border, mono font, height). The popover has a 2 px ink border on paper, the selected day in rust, a focus ring, light and dark. Both locales read day first, start weeks on Monday and use a 24 h clock (English follows `en-GB`). At 375 px the popover fits the screen and every tap target is at least 44 px. The values the forms exchange do not change, and the end still follows the start (row 34). |
| 37 | Where do the course map, the elevation profile and the followed runners sit on the public pages? | Followed runners above the map, profile beside it · **one card with Map and Elevation tabs, followed runners elsewhere** | **One card with two tabs** (operator, 2026-12-15: "following devrait être ailleurs, là c'est moche que ça décale. L'élévation devrait être un onglet à la place de la map"). The course card shows Map or Elevation, one at a time, Map first; the choice is not remembered. The followed-runners strip leaves the spot above the map and goes where the mockup puts it, or with the runner list when the mockup has no place, so nothing shifts the card. The map tiles fill the frame at every width and after switching back from Elevation. The distance and climb line stays under the card. |
| 38 | How does a runner sign in? | Google only (row 5) · **Google, or an email and a password** | **Google, or an email and a password** (operator, 2026-12-15: "je veux aussi qu'on puisse se connecter avec email et mdp simple"). This extends row 5. A runner creates an account with a name, an email and a password of at least 8 characters, the same fields a Google account brings, then signs in with the email and the password. Both kinds get the same 30-day session cookie, so the shotgun, the claim of a signed-out click, the relay team, the payment and the self-punch read one account whatever its kind. |
| 39 | Can a password account be an organiser? | Yes, by its email · **never** | **Never** (session brief, 2026-12-15). An organiser is recognised only through an email Google verified. A password account whose email is on an organiser list is a plain runner account, and the admin entry keeps only the Google button. |
| 40 | What happens when one email is used by both methods? | Link the two · **one method per email** | **One method per email, no linking** (session brief, 2026-12-15). An email that already has a Google account cannot create a password account, and an email with a password account cannot sign in with Google. The form says which method that email uses, in French and English. |
| 41 | How is a password protected? | **Salted scrypt from `node:crypto`, a limit on failed attempts** · a password library | **Salted scrypt, no new dependency** (session brief, 2026-12-15). Each password gets its own random salt and is compared in constant time. The budget is the session's choice, the one pragma's sign-in uses: more than 5 attempts on one email within 15 minutes are refused until the window ends, counted in the database. A sign-in with an unknown email and one with a wrong password get the same answer. |
| 42 | Is the email checked, and can a forgotten password be reset? | Send a code by email · **no email at all** | **No email at all** (session brief, 2026-12-15). The repository has no email sending, so this change has no email check and no self-service reset.  Row 44 covers a forgotten password. |
| 43 | Where is the email and password form? | **Under the Google button on every runner sign-in screen** | **Under the Google button** (session brief, 2026-12-15). The sign-in panel shows a separator "ou" (en "or"), then a two-way switch "Se connecter" / "Créer un compte" (en "Sign in" / "Create an account"), then the fields and one primary button, in the site's existing field and button styles. It shows on Compte and on every page that asks a runner to sign in, the claim of a signed-out click included, and not on the admin entry (row 39). No explanation sentence (row 23). It works at 375 px. |
| 44 | How does a runner get back in after forgetting a password? | A self-service reset by email (row 42 rules it out) · **an organiser sets a temporary password** | **An organiser sets a temporary password** (operator, 2026-12-15). In the admin Inscriptions tab, a card "Mot de passe oublié" (en "Forgotten password") takes the account's email and a temporary password of at least 8 characters, and each registration row of a password account carries a "Nouveau mot de passe" (en "New password") action with the email filled in. Google accounts show no such action, and the API answers 404 for an email with no password account. The reset signs the account out everywhere and clears its failed attempts. At the next sign-in with the temporary password, the form asks "Nouveau mot de passe" and signs in only once one is chosen. A reset by anyone but an organiser is refused with 403, a password account on the organiser list included (row 39). |
| 45 | What happens when someone signs in with Google on an email that has a password account? | Refuse with `email-uses-password` (row 40) · **Google wins** | **Google wins** (operator, 2026-12-15: "Garder Google gagne"; proposed by the session after technical validation found that row 40 lets anyone who types an address before its owner lock that owner out of Google for good, organisers included, because a password account proves no email, row 42). Replaces the second half of row 40. Google proves the email, so a Google sign-in on that email takes the account over: the account becomes a Google account, its password credential and failed attempts are deleted, its other sessions end, and its registrations stay with it. A password sign-in on that email then answers `email-uses-google`. A password sign-up on an email that has a Google account is still refused. If a Google sign-in and a password sign-up for one email land at the same instant and both create an account, the next Google sign-in removes the password credential, so the password account can no longer be entered. |
| 20 | Is there a receipt? | No · a printable page from Mon compte | **A printable page** (session, 2026-12-12, from the canvas "REÇU" stub). It states the amount recorded when the organiser marked the bib paid, not the current price. Every relay member sees the team's receipt, because the team paid once. |
| 8 | Station passages | Volunteer, QR or NFC, GPS | Capture is decided in another session (operator, 2026-12-11). This spec stores a `station passage` with a `source`, and the admin edits the station list per edition: name and km along the track. |
| 9 | Self-punch | **Only the signed-in runner for their own bib, and organisers for everyone** · keep it open | **Runner and organisers** (operator, 2026-12-11). A signed-in runner punches their own finish. For a relay, any member punches the team's loop and picks who ran it. Organisers punch everyone from the admin. Spectators no longer see a punch button. |
| 10 | Push | **Web Push with VAPID**, reusing the `web-push.adapter.ts` that `talos` and `pragma` already ship · email (SES) | **Web Push** (operator, 2026-12-11). Pushes cover shotgun opening, seat won, payment reminder, bib confirmed and each passage of a followed runner. On iPhone the site explains the Home Screen step when the bell is tapped. A third app importing the adapter moves it into `@borso/shared` (admission rule). It needs one VAPID secret. |
| 11 | Night switch | Stored `sunset_at` / `sunrise_at`, plus a manual toggle · a suncalc dependency · **the device's system theme** | **The system theme** (operator, 2026-12-12: "J'aimerais qu'il suive le thème système", replacing stored times plus a toggle from 2026-12-11). The site has no theme toggle and no sunset switch. |
| 12 | Basemaps | Esri dark (today) · **IGN WMTS Plan and Ortho, plus the topo view** | **IGN** (session, 2026-12-11), as on the approved canvas. Tiles loaded with no key (measured 200). Usage is free and unlimited (cartes.gouv.fr/cgu). The plan reads each layer's attribution text from its metadata. |
| 13 | Archived runner pages | Today `/r/:slug` reads only the current edition (`RunnerProfilePage.tsx:236`) | **`/r/:edition/:slug`** (session, 2026-12-11). Defect found, fixed here. |
| 14 | Punch correction screen | The API exists (`PUT /api/admin/punches/:id`) but has no caller | **Wire it into the Corrections tab** (session, 2026-12-11). Defect found, fixed here. |

**Canvas realigned on these decisions** (step 12, operator's go on 2026-12-11, published the same day):
- Créer un compte keeps only the Google button. Row 39 (2026-12-15) adds the email and password form under it.
- Shotgun gains a Solo / Relais switch, a team name for relays, the signed waiver and the rules file. The certificate upload is gone. New board: "Shotgun · relais".
- Paiement shows the transfer details with a copy button each (IBAN, reference, Wero) and the deadline.
- Mon compte shows "Décharge · signée" and a link to the team.
- New board "Équipe relais": members, each waiver's status, the join link.
- New board "Live · relais": the relay ranking, with the current runner's name.
- Admin config gains relay seats, team size, the IBAN, the Wero number, the stations, the organisers and the PPS switch. The admin entry shows the Google button, not the PIN.

**Still open on the canvas:**
- The station times (S1 to S5) assume a capture method that is still being chosen.
- The shotgun date 17 Jan 2027 12:00 is a placeholder until the organisers set it in config.

**Out of scope:** card payment (Stripe is the next step if row 1 changes), automatic bank reconciliation, the station capture hardware, results with timing chips, a native app.

**Organiser tasks outside the site**
- Insurance and declaration. Whether the loop uses a public path decides the R331-6 declaration, which is filed 2 months ahead, so before 1 March 2027.
- How a private individual declares the entry fees for tax is unknown. Ask an accountant.

## Architectural choices

| ADR | Decision | What it constrains downstream |
|---|---|---|
| [ADR-2026-12-11T1737](../../../../adr/2026-12-11T1737-last-loop-lepin-signs-in-with-google-identity-services.md) | Google sign-in with `google-auth-library` (row 5) | User key is Google `sub`; one OAuth client id per stage; consent screen on borso.fr |
| [ADR-2026-12-11T1739](../../../../adr/2026-12-11T1739-web-push-adapter-moves-to-the-shared-package.md) | Web Push moves to `@borso/shared` (row 10) | `talos`, `pragma`, `last-loop-lepin` import one adapter; VAPID secret per app |
| [ADR-2026-12-11T1740](../../../../adr/2026-12-11T1740-last-loop-lepin-bibs-are-paid-by-transfer-behind-a-payment-method-seam.md) | Payment method seam with transfer first (row 1) | Shotgun and bib status never read provider fields directly |
| [ADR-2026-12-11T1738](../../../../adr/2026-12-11T1738-last-loop-lepin-organisers-sign-in-with-google-only.md) | Organisers sign in with Google only; the shared PIN is removed (row 6) | `admin_credentials` and `auth_attempts` are dropped; every admin route checks an organiser account |

## Changes

### Types / domain model
```ts
type RegistrationKind = 'solo' | 'relay';
type SeatStatus = 'waitlisted' | 'holding' | 'confirmed' | 'expired' | 'withdrawn' | 'refunded';
interface ShotgunRequest { id: string; editionSlug: string; accountId: string; teamId: string | null; requestedAt: string } // rank = order by requestedAt, id
interface PaymentInstructions { amountCents: number; iban: string; reference: string; weroHandle: string | null; deadline: string }
interface WaiverAcceptance { accountId: string; editionSlug: string; textVersion: string; textSha256: string; acceptedAt: string }
interface StationPassage { editionSlug: string; runnerSlug: string; stationId: string; loopIndex: number; passedAt: string; source: 'volunteer' | 'qr' | 'nfc' | 'gps' | 'admin' }
// Edition config adds: payeeIban, weroHandle, requiresLicenceOrPps (default false), organiserEmails[], shotgunOpensAt, soloSeats (default 50), relaySeats, relayTeamSize, priceCents (empty until set), whatsappUrl, stations[]
```

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| accounts | own record (Google `sub`, email, name, birth date, emergency contact) | Créer un compte | Own record, created at Créer un compte. 2026-12-11 |
| teams | own record, with its members as part of it | Créer un compte (relay), members via the join link | Own record, members part of it. 2026-12-11 |
| shotgun_requests | own record, carrying the payment status, the reference and the deadline | Shotgun ("Mon dossard"), marked paid from Admin | Own record, payment part of it. 2026-12-11 |
| waiver_acceptances | own record, one per person per edition | Paiement / Confirmation | Own record. 2026-12-11 |
| account_sessions | part of accounts (one signed-in device) | Créer un compte, the admin entry | Part of the account; the operator chose Google sign-in for everyone and no PIN. 2026-12-11 |
| edition_settings | part of editions, kept 1:1 in its own table because DSQL adds no NOT NULL or default column | Admin config | Part of the edition (shotgun date, seats, price, IBAN, Wero, WhatsApp, organisers, PPS switch), per the canvas the operator approved. 2026-12-11 |
| stations | part of editions | Admin config | Part of the edition. 2026-12-11 |
| station_passages | own record | passage capture, Admin | Own record. 2026-12-11 |
| follows | own record, per device, no account needed | Live suivre, star | Own record, per device. 2026-12-11 |
| push_subscriptions | own record, per device | bell, "M'alerter" | Own record, per device. 2026-12-11 |
| team_members | part of teams (one slot per member) | the team join link `/e/:code` | Part of the team, as the operator's answer for teams says. 2026-12-11 |
| payment_reference_claims | part of shotgun_requests (holds one reference unique without a lock) | Shotgun click | Session decision, no screen of its own: DSQL has no unique sequence, so the claim row makes the reference unique. 2026-12-11 |
| edition_participant_claims | part of shotgun_requests and team_members (one person in one edition) | Shotgun click, team join | Session decision, no screen of its own: it stops one account holding a solo seat and a relay slot in the same edition. 2026-12-11 |
| notification_deliveries | part of the push alerts (one row per alert kind and subject) | the 1-minute schedule | Session decision, no screen of its own: it keeps a push from going out twice. 2026-12-11 |
| vapid_key_pair | part of the app's push setup (one row) | first push send | Session decision, as pragma does (ADR 2026-10-23T0932). 2026-12-11 |

### Test strategy
- **Unit tests at 100 %** on the pure cores:
  - shotgun ranking and seat assignment, including deadlines, withdrawals and seat-count changes;
  - payment reference generation;
  - station passage ordering;
  - who may self-punch.
- **Visual validation** drives every happy-path step and edge case above on the seeded local app, at 375 px and on desktop, in the light and dark system themes.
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
