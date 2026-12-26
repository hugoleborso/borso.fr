# A mashup or an inspired song shows the tracks it is made from

## Perspectives confronted

> *Hard gate: every checkbox below must be ticked **and** carry a one-line justification before any other section is drafted. A box may be ticked only after the user has answered at least one question from that perspective, OR has explicitly confirmed that the perspective is degenerate for this feature. The main session asks with `AskUserQuestion`. A subagent has no such tool, so it returns the question to its caller, as SKILL.md's *A piloted subagent cannot ask* says, and ticks the box once the answer comes back in its brief. Silent self-reported "N/A" is the failure mode this gate is built to prevent.*

- [ ] **Client / business** — <one-line: what was confirmed; or "user confirmed degenerate because <reason>">
- [ ] **Product** — <one-line>
- [ ] **Tech-lead** — <one-line>
- [ ] **Developer** — <one-line>
- [ ] **Designer** — <one-line>

<!-- Optional fallback if a perspective is genuinely missing despite a confront attempt:
> ⚠️ Missing <perspective> discussion
Use only when the user knowingly defers the perspective for a follow-up; never as a substitute for the checklist. -->

## Why

> *Describe what is requested. Describe how it contributes to the business or user value. Level 2: relate it to your product's critical performances.*

- Operator's ask (2026-12-26): a "mashup" kind of song, made of as many tracks as wanted picked from the search, in an order, shown with a cover composed from theirs. The same for a song that has an inspiration, such as "Pragma Struck" for "Thunderstruck".
- Gemba (production read, 2026-12-26): the catalogue already holds three such songs as plain rows: "Mashup : Tout donner / Wati by Night / Ma direction", "Killing Me Softly / Mourir sur scène" and "Pragma Struck". None has a Deezer track, a cover, a duration or a Spotify track, so each shows initials on a colour, counts for nothing in a setlist's duration and is left out of the Spotify playlist.
- **Output metric** (lagging, the end-state we care about): one measurable objective — revenue / quality / lead time / productivity / adoption / learning. A wish-list of four objectives means none of them. Output metrics are *not* asserted by `/visual-validation`.
- **Input metric(s)** (leading, controllable, observable): the behaviour(s) that — when consistently executed — produce the output metric. Each is a named flow or numeric threshold that a future Claude session can drive via `/visual-validation` or measure via analytics. See [`input-vs-output-metrics`](../../../../../.claude/skills/specification/standard.md#input-vs-output-metrics-amazon-flywheel) for the framing.
- Any field observation (Gemba) that validates the **problem** exists, not just that the solution is wanted.

## Result

> *Include the final result: Figma / proof-of-concept / wireframes / API endpoints / CSV dashboard.*

- The final, visible result. Embed mockups, screenshots, or before/after diagrams inline. A new screen links the mockup the operator chose, as `Mockups: <claude.ai artifact URL>`, before its code.
- For backend-only features, show the endpoint shape or the dashboard row that did not exist before.
- "No visible result" is a red flag — name it.
- **Audience:** who can open the result, and where it lives. A page, a report or a dashboard published where the repository's other outputs go is public by default; say so, or say why it is not.

## Use cases / edge cases

> *Use a visual interface to explain how the feature will work: BPMN / sequence diagram / domain modelling (DDD) / database changes.*

- **Visual first.** BPMN / sequence diagram / domain model. Plain text only when a visual is genuinely overkill.
- Numbered happy path.
- Bulleted edge cases.
- Bulleted error cases.
- If a case is not listed here, it does not exist for this iteration.

## Questions, Options and Decisions

> *List the hard points you need to solve. This part is needed to help your team understand your way of crafting the feature. Empower your reflection with LLM. Include ADRs, POCs, blueprints considered as support, and what has been put out of scope.*

| Question | Options | Decision (date) |
| --- | --- | --- |
| Is an inspired song the same thing as a mashup of one track? | One mechanism, source tracks on any song · two kinds chosen at creation · an inspiration on top of a mashup | One mechanism. Any song takes source tracks from the search. One makes it an inspired song, two or more a mashup, and no kind is chosen (operator, 2026-12-26). |
| What duration does a song with source tracks count for in a setlist? | Sum of its source tracks, editable · the sum, fixed · typed by hand only | The sum of its source tracks as soon as they are added, and a member can type another duration in its place (operator, 2026-12-26). |
| Where does a member give that duration? | A field on the form · only on the song page afterwards | The screen that adds source tracks asks for the estimated duration right there, prefilled with the sum (operator, 2026-12-26, "il faut vite demander dans l'interface de création de mashup ou d'inspiration la durée estimée"). |
| What does the Spotify export put in the playlist for a song with source tracks? | Every source track in order · the first only · mashups only · nothing, as today | Every source track, in order, in the song's place. A source track Spotify does not have is the only one listed as off Spotify (operator, 2026-12-26). |
| Must a source track be a song of the band's catalogue? | Attached to the song only · a catalogue song · either | Attached to the song, taken from the Deezer search. It is not in the catalogue, takes no vote and enters no setlist on its own (operator, 2026-12-26). |
| Which screens add and order source tracks? | Add and edit · edit only · the song page itself | The add-song and edit-song screens both (operator, 2026-12-26). |
| How many source tracks can one song hold? | 12 · 30 · 6 | 12, and the add control leaves at the twelfth (operator, 2026-12-26). |
| Can a song with source tracks keep a Deezer track of its own? | One or the other · both, source tracks first · both, own track first | One or the other. Adding a source track on the form removes the song's own Deezer track, so cover, estimated duration, listening and playlist always come from the source tracks (operator, 2026-12-26). |

- One row per hard point. Keep resolved decisions — future-you will need the reasoning.
- Reference full ADRs (`docs/adr/`) and blueprints rather than duplicating their contents.
- **Out of scope:** explicit list.

## Architectural choices

> *One row per decision this feature could not take on its own — a new
> dependency, a new secret, a schema column driven by an external service, a
> cross-cutting structural choice. Each is ratified as an ADR and committed
> **before** any code is written. `/technical-conception` reads this table for
> the ADR numbers its plan must reference, and `/feature-pipeline`'s stage 1
> reads it to decide whether a run can start at all.*
>
> *No such decision? Say so in one line and keep the heading, because an
> absent section cannot be told from an unanswered question.*

| ADR | Decision | What it constrains downstream |
|---|---|---|
|  |  |  |

## Changes

> *Show types you need to create/update (DDD). Show database changes. Include the architectural schema and files to change (use LLM for challenging). Show the test strategy that will give you 100% confidence the feature is working without defects.*

### Types / domain model
```ts
// New value objects, entities, and the request and response body of every route.
// Each value a person enters names what the screen shows before anyone touches it (a bid shows 0, not a dash).
```

### Database changes
```sql
-- Migrations, new columns, indexes.
```

### Records

One row per table the spec creates, answered by the operator before the plan starts. `scripts/check-spec-records.sh` refuses a `CREATE TABLE` with no row, or a row with no dated answer.

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| <table> | <own record · part of <other record>> | <the screens a member creates it from> | <answer, YYYY-MM-DD> |

### Files to change
```
src/.../New.ts                       // NEW
src/.../Existing.ts                  // UPDATE: <what>
```

### Test strategy

> *The validation pipeline must be **autonomous** — a future Claude session running `/visual-validation` and `/technical-validation` should be able to clear the spec without a human-in-the-loop manual sweep. "I'll click around to check it" is **not** a valid test strategy. List the autonomous pieces below; each pure helper goes through unit tests, each behavioural use case goes through `/visual-validation`, the diff goes through `/technical-validation`.*

- **Unit tests on pure utilities.** Every file matching `**/*.utils.ts` ships at 100% coverage (statement / branch / function / line). List the new utility files this feature introduces, and any pure helpers extracted from existing modules.
- **Visual validation.** Every numbered happy-path step and every edge / error case under *Use cases / edge cases* is asserted by the `/visual-validation` agent driving the running app via agent-browser. The agent reads this section to build its assertion list, so phrasing matters. *Visual-validation drives **input metrics only.** Output metrics named in the Why are **not** in scope for this gate — call this out explicitly so a green visual-validation run is not mistaken for proof that the output metric has moved.*
- **Technical validation.** `/technical-validation` runs after the implementation lands: lint + knip + typecheck + build + the unit-test runner above, plus a per-Q.O.D. correctness pass on the diff.
- **Coverage gates already in place** stay in place: `infra/cdk/**` and `infra/shared/**` are 100% line-coverage gated and any change here must restate the impact.
- **Manual sweeps are not allowed as the test strategy.** They are at most a *belt* on top of the automated suspenders, called out under "Production strategy → Manual smoke after deploy" if relevant.

## Production strategy

> *Include what analytics you will add and the key metrics to consider to make the feature a success. Include error cases you manage and how it reflects in your alerting system.*

### Analytics

> *Split into input metrics (leading, controllable, instrumented in code) and output metrics (lagging, real-world, measured out-of-band). The input metrics are the ones CI / dashboards alert on; the output metrics are the ones a human reviews monthly to confirm the input metrics are still the right proxy.*

**Input metrics** (driven by named events, gated by thresholds):
- Named events (e.g. `feature_action_completed`).
- Metrics + thresholds (p50 / p75 / p90 where relevant).
- Success criteria, ideally over a rolling window.

**Output metric(s)** (lagging, measured out-of-band — **not** an automated CI gate):
- Define how the team will check, monthly or per-quarter, whether the input metrics are still the right proxy for the output metric. *e.g. "monthly NPS survey", "self-report from the clan", "month-over-month retention cohort".*
- If you cannot articulate how the output metric will be measured at all, the spec is hiding behind an unmeasurable goal — sharpen it or change it.

### Zero-defect strategy
- Named error classes, when each one fires, where it surfaces (Sentry tags, log fields).
- Alerting thresholds (e.g. *N occurrences in M minutes in production*).
