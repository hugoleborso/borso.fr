# Spec template

Copy this into `docs/features/<app>/<feature-slug>/spec/spec.md` and fill it in. Section names and italic guidance match the canonical Theodo Academy template — keep them identical so local specs and external specs read the same.

Drop text supporting material (HTML or SVG mockups, BPMN exports, design-tool bundles) **next to `spec.md`** inside the same `spec/` folder rather than inlining megabytes into the spec body. A raster image or a recording never goes there: `scripts/gates/no-media-in-docs.gate.ts` refuses it, because a merge keeps it in main's history. Publish it with `scripts/pr/publish-screenshots.sh <spec folder> <file>...` and link the URL it prints.

The block-quoted prompt under each heading is guidance for the author; delete it once the section is written.

---

# <Feature title — phrased as the user-visible outcome>

Page: <private artifact URL, built as page.md says>

## Perspectives confronted

> *Hard gate: every checkbox below must be ticked **and** carry a one-line justification before any other section is drafted. A box may be ticked only after the user has answered at least one question from that perspective, OR has explicitly confirmed that the perspective is degenerate for this feature. The main session asks with `AskUserQuestion`. A subagent has no such tool, so it returns the question to its caller and ticks the box once the answer comes back in its brief. Silent self-reported "N/A" is the failure mode this gate is built to prevent.*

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

- The user / business / customer value, in one paragraph.
- **Output metric** (lagging, the end-state we care about): one measurable objective, whose figure is the *Success* table's. A wish-list of four objectives means none of them. Output metrics are *not* asserted by `/visual-validation`.
- **Input metric(s)** (leading, controllable, observable): the behaviour(s) that — when consistently executed — produce the output metric. Each is a named flow or numeric threshold that a future Claude session can drive via `/visual-validation` or measure via analytics. See [`input-vs-output-metrics`](./standard.md#input-vs-output-metrics-amazon-flywheel) for the framing.
- Any field observation (Gemba) that validates the **problem** exists, not just that the solution is wanted.

## Result

> *Include the final result: Figma / proof-of-concept / wireframes / API endpoints / CSV dashboard.*

- The final, visible result. Embed mockups, screenshots, or before/after diagrams inline. A new screen links the mockup the operator chose, as `Mockups: <claude.ai artifact URL>`, before its code. A text sketch names the icon each of its glyphs stands for, by the name the application gives it, and lists each place a rule that says "wherever" reaches.
- For backend-only features, show the endpoint shape or the dashboard row that did not exist before.
- "No visible result" is a red flag — name it.
- **Audience:** who can open the result, and where it lives. A page, a report or a dashboard published where the repository's other outputs go is public by default; say so, or say why it is not.

## Use cases / edge cases

> *Use a visual interface to explain how the feature will work: BPMN / sequence diagram / domain modelling (DDD) / database changes.*

- **Visual first.** BPMN / sequence diagram / domain model. Plain text only when a visual is genuinely overkill.
- Numbered happy path. Each situation a sentence covers and whose answer could surprise is a `- Case:` line under it, with what the user then gets. The question step writes them.

  ```markdown
  6. A link that is unknown, already used or older than one hour is refused, and the page says to ask for a new one.
     - Case: the link is longer than the schema accepts. The page says to ask for a new one too.
     - Case: the network drops while the link is checked. The page says so and offers to try again.
  ```

- Bulleted edge cases.
- Bulleted error cases.
- If a case is not listed here, it does not exist for this iteration.

## Questions, Options and Decisions

> *List the hard points you need to solve. This part is needed to help your team understand your way of crafting the feature. Empower your reflection with LLM. Include ADRs, POCs, blueprints considered as support, and what has been put out of scope.*

| Question | Options, and why each refused one was refused | Decision (date) | Decided by |
| --- | --- | --- | --- |
|  |  |  | operator · session |

- One row per hard point. Keep resolved decisions — future-you will need the reasoning.
- Reference full ADRs (`docs/adr/`) and blueprints rather than duplicating their contents.
- **Out of scope:** explicit list.

## Needs from the operator

> *Everything the release needs that only he can give: a secret, a console setting, a right, a dispatch, a device. Each row is proven before the go. None? Say so in one line and keep the heading.*

| Need | What it unblocks | Proven by (command, result, date) |
| --- | --- | --- |
|  |  |  |

## Go

> *His dated answer to the go question, asked in the chat, which covers the merge, the deploy of the named applications, the library choices, the kaizen session and the success check. Written last.*

## Decided after the go

> *Left empty by the spec. Each decision the session took alone, with the option refused and why. `/check-feature-success` reports them.*

| Decision | Refused option | Why |
| --- | --- | --- |

## Architectural choices

> *One row per decision this feature could not take on its own — a new
> dependency, a new secret, a schema column driven by an external service, a
> cross-cutting structural choice. The go ratifies each one, and the session
> then writes its ADR and commits it **before** any code is written. Code of
> our own for a problem a library already solves is a row too, with the reason
> each library was refused. `/technical-conception` reads this table for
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

One row per table the spec creates, answered by the operator before the plan starts. `scripts/gates/spec-records.gate.ts` refuses a `CREATE TABLE` with no row, or a row with no dated answer.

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

> *Split into input metrics (leading, controllable, instrumented in code) and output metrics (lagging, real-world, measured out-of-band). The input metrics are the ones CI / dashboards alert on; the output metric is the *Success* figure, which a scheduled session reads once.*

**Input metrics** (driven by named events, gated by thresholds):
- Named events (e.g. `feature_action_completed`).
- Metrics + thresholds (p50 / p75 / p90 where relevant).
- Success criteria, ideally over a rolling window.

### Success

> *One figure read from the production database, about something people did, such as « members who saved a mashup », never a latency or a count of deploys. The query runs once before the go, with `scripts/db-read.sh`, to prove it and to record the baseline. Where it reads a table the feature creates, stand in for that table with an empty one, `WITH new_table AS (SELECT 1 AS id WHERE false) SELECT …`, and write the final query beside it. No go without this row.*

| What people do | Query | Baseline (value, date) | Threshold | Checked how many days after production |
| --- | --- | --- | --- | --- |
|  |  |  |  |  |

### Zero-defect strategy
- Named error classes, when each one fires, where it surfaces (Sentry tags, log fields).
- Alerting thresholds (e.g. *N occurrences in M minutes in production*).
