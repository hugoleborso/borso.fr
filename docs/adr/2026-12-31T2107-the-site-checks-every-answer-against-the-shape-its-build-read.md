# ADR-2026-12-31T2107: The site checks every answer against the shape its build read

- **Status:** proposed
- **Date:** 2026-12-31
- **Deciders:** hugoleborso
- **Tags:** answers-of-another-version, area: front end

## Context

A site reads its API through the Hono client, which types each answer with the router of the same commit and erases that type at run time. A site often reads the answer of another commit. A page stays open through a deploy, a service worker returns a copy, the browser returns a kept response, or the site is live before its API. On 2 November 2026 a Pragma member lost the whole catalogue to songs written on 15 September under a renamed field. Pragma's rule is that a new version erases nothing the phone holds, and Talos must keep reading offline. The eight sites have 400 routes that answer JSON.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | author | high | A read that cannot be drawn must not take the screen down | The replay of 2 November, and a page left open while the API renames a field |
| Covers a page left open through a deploy | author | high | That path has no cache to clear | The same replay with no worker and no kept query |
| Keeps what the phone holds when its shape still fits | author | high | A new version erases nothing | Reads kept by one build and reopened by the next |
| Nothing for the author to remember | author | medium | A version bumped by hand and a guard per field both failed here | Steps left when a route is added |
| Code of our own | author | medium | The operator turned down a script that hashed response types on 23 November | Lines, tests apart |

## Decision

**The build writes the shape of every answer, and the one API client refuses another shape.** A Vite plugin reads the router type through the TypeScript 7 compiler and writes the shapes into the bundle. `createApiClient` compares each JSON answer with its shape. A closed list of values is part of the shape, so a value renamed or added later is refused too. A refused answer offers the reload. It is the only option that covers a page left open and still keeps a kept read whose answer did not change.

## Consequences

- `+` A field the site reads is present, or the read fails where the screen already handles a failed read.
- `+` A new route is checked with no line to write.
- `+` A page of an older version says so and offers the reload, so the member leaves it when nothing is being typed.
- `+` Pragma signs its kept reads with the answers of their routes. A list that holds a part of an answer reopens in the next version when those answers did not change.
- `-` A value added to a closed list refuses the answer on every page left open, even on a screen that would have drawn it. The member keeps what is shown and reloads.
- `-` A hook that starts to keep another part of an unchanged answer reopens the old part. It needs a new query key.
- `-` 385 lines of our own read types through `typescript/sync`, an interface TypeScript may change. It did once, from 7.0.2 to 7.1.2. The entry and one call were renamed, the tests and the type check stopped, and the answers of the 8 apps stayed the same. When it changes again the build fails, and names what the compiler did not give.
- `-` A declared type that lies about its JSON refuses a working answer. The answers of 8 local APIs were compared with their shapes on 31 December and none was refused, but not every route answered.
- `-` A write the API accepted can have its answer refused. The change is kept, and the member reads a failure.
- `-` 0.3 to 4.4 KB more in each bundle, compressed, and 4 to 8 seconds more in each build on a loaded machine.
- `~` `vite dev` and the tests check nothing, because their site and API come from one commit.

## Alternatives considered

### Option A — Shapes written by the build (chosen)

- **Raised by:** author
- **Summary:** `readAnswerShapes` writes the shapes and `createApiClient` checks each answer. A foreign read is asked once more past the HTTP cache, then refused and reported.
- **Strengths:**
  - It holds whatever path the answer took.
  - A field renamed in each of the 398 answers that have one was refused 398 times. A new value planted in each of the 902 closed lists they hold was refused 902 times.
- **Costs:**
  - 670 lines, tests apart, of which 385 read the compiler. The script turned down on 23 November had 137.
- **Rationale:** It wins on the three high criteria. Its code is the price.

### Option B — typia (rejected)

- **Raised by:** author
- **Summary:** [typia](https://typia.io/docs/) compiles `typia.is<T>()` into a checker of `T`.
- **Strengths:** A maintained library, and no compiler code of our own.
- **Costs:** Its README, version 15.7.0, says the stock `tsc` and `tsx` cannot apply it and that `ttsc` is required. This repository checks types with `tsc` and runs its scripts with `tsx`. It also needs one written call per type, so 400 calls, and a forgotten one checks nothing.
- **Rejection rationale:** It loses on what an author must remember. It was read and not run, so a version that takes a whole router would reopen the choice.

### Option C — Zod schemas on the reads (rejected)

- **Raised by:** author
- **Summary:** Each site parses each answer with a schema, as Pragma's catalogue did until 25 May 2026.
- **Strengths:** An installed library, and the same refusal.
- **Costs:** 400 schemas that repeat what the API declares.
- **Rejection rationale:** It loses on what an author must remember. The second copy of the contract is what the Hono client removed.

### Option D — Refuse every answer of another build (rejected)

- **Raised by:** author
- **Summary:** The site sends its build, and an answer of another build is dropped. Next.js names this `deploymentId` and SvelteKit names it `version`. The page then reloads.
- **Strengths:** Little code.
- **Costs:** Every deploy drops every kept read, including those whose shape did not change, and a reload loses what a member is typing.
- **Rejection rationale:** It loses on keeping what the phone holds.

### Option E — do nothing (rejected)

- **Raised by:** author
- **Summary:** Pragma's worker has kept no answer since 3 November, so the crash of 2 November cannot come back by that path.
- **Strengths:** No code.
- **Costs:** Talos draws an empty page offline after an update, and any page left open can crash when a field it reads is renamed. Both were replayed on 31 December.
- **Rejection rationale:** It loses on the page left open.

## Scores

|             | A, shapes | B, typia | C, Zod | D, build | E, nothing |
|---|---|---|---|---|---|
| Users | ✓ the read fails, the list stays | ✓ the same | ✓ the same | ✗ a reload loses the typing | ✗ the screen is lost |
| Page left open | ✓ refused | ✓ refused | ✓ refused | ✓ refused | ✗ crash |
| Keeps what fits | ✓ compared by shape | ✓ the same | ✓ the same | ✗ dropped at each deploy | ✓ kept |
| Nothing to remember | ✓ read off the router | ✗ one call per type | ✗ one schema per answer | ✓ one header | ✗ a guard per field |
| Code of our own | ✗ 670 lines | ✓ one call per type | ✗ 400 schemas | ✓ little | ✓ none |

## Implementation pointers

- Spec: none, a kaizen
- Plan: none
- Commit: the commit adding this file
- Files: `packages/shared/build/answer-shapes.config.ts`, `packages/shared/build/declared-answer.core.ts`, `packages/shared/http/browser/answer-shape.core.ts`, `packages/shared/http/browser/api-client.adapter.ts`, `packages/shared/http/browser/reload-offer.adapter.ts`, `packages/shared/http/browser/reload-offer.core.ts`, `apps/pragma/site/src/lib/queries/persisted-query.core.ts`, `lint-rules/no-direct-api-fetch-in-site.js`
- Related ADRs: builds on [ADR-2026-12-25T1157](./2026-12-25T1157-pragma-is-offline-first-through-tanstack-db.md)
