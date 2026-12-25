# The whole band is on the phone, with or without network

> ⚠️ Draft of 2026-12-25. The operator has ratified nothing yet, and the open questions are in *Questions, Options and Decisions*.

## Perspectives confronted

- [ ] **Client / business**
- [ ] **Product**
- [ ] **Tech-lead**
- [ ] **Developer**
- [ ] **Designer**

> ⚠️ Missing client, product, tech-lead, developer and designer discussion

## Why

For the band, in rehearsal rooms and venues with a poor signal. Today the phone keeps the next session and the pages already opened. At the concert of 2026-12-17 a setlist seemed to be missing, because nothing had loaded it. Each new kind of data needs its own case, and one was forgotten.

The operator asked for an application that is offline first, with standard things reused and little hand-written code.

- **Output metric:** no member finds something missing on stage or in rehearsal.
- **Input metrics:** each screen in scope opens with no network without having been opened before. A read route in neither group fails a test. An opening where nothing changed receives no list again.
- **Field observation:** [the setlist missing on stage](../../../../dantotsus/the-setlist-missing-on-stage.md). It reproduces the loss on two production builds.

### What the data weighs

Measured in production on 2026-12-25.

| Data | Count | Weight |
| --- | --- | --- |
| Songs, with their text charts | 139 | 444,000 characters |
| Everything else in text, twelve tables | 526 rows | 86,000 characters |
| Recorded takes, audio | 27 files | 271 MB |
| Posters | 4 files | 12 MB |

The texts are light. The audio is about five hundred times heavier.

## Result

No new screen. The existing screens show what they show today, with no network. *Open: what a screen shows for what stays online only.*

- **Audience:** the signed-in members.

## Use cases / edge cases

*Written as the operator answers.*

Proposed, to confirm with him:

- A refused change leaves by itself once a row it depends on is deleted, even when the change does not name that row: the lane of a clip, the song of a setlist entry or of a commented take. The phone holds the links between rows.
- Each behaviour of [the merged spec](../../writes-survive-the-network/spec/spec.md) still holds. Behaviour 13 widens from the next session to everything.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Which recorded takes can be heard with no network? | None, the ones already listened to, or every one | open |
| What does a screen that needs the network show without it? | | open |
| What happens when two members change the same thing, one of them offline? | Last to arrive wins, as today, or something else | open |
| What stays online only? | | open |
| Which library carries it? | [ADR-2026-12-25T1157](../../../../adr/2026-12-25T1157-pragma-holds-the-whole-band-on-the-phone.md), options A to G | open, A recommended |

**Out of scope:** the other applications, and visitors with no account.

## Architectural choices

| ADR | Decision | What it constrains downstream |
|---|---|---|
| [ADR-2026-12-25T1157](../../../../adr/2026-12-25T1157-pragma-holds-the-whole-band-on-the-phone.md) | Proposed: keep TanStack Query, load everything, one tag per list, keep the outbox | Every read route is on the phone or a listed exception |

## Changes

*After the product answers.*

### Types / domain model

### Database changes

None expected with option A.

### Records

None expected with option A.

### Files to change

### Test strategy

## Production strategy

*After the product answers.*

### Analytics

### Zero-defect strategy
