# ADR-2026-12-15T1338: three.js draws the concert stage from a scene file

- **Status:** accepted
- **Date:** 2026-12-15
- **Deciders:** hugoleborso
- **Tags:** gear-stage-3d, pragma, front-end

## Context

Pragma's Gear page has to show a concert stage in 3D, where every object and
every cable answers a tap. The stage exists as a private page drawn with
three.js 0.147: 49 objects, 776 meshes and 19 cables, built by 33 KB of dense
procedural code. The operator asked to port it and named three.js. Pragma had
no 3D dependency. Its members open it on phones, often on a venue's network, so
the pages that show no stage must not pay for it. What stays open is how the
scene is stored and how React drives it.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | The stage must look and answer as the one the band saw | The two renders compared side by side at the audience view |
| Nothing loads before the stage opens | operator | high | Every other page stays as light as it was | The built entry chunk names no three.js module |
| The next stage change is small | author | medium | A venue moves a speaker, and a session has to move it too | The number of files a moved object touches |
| The code passes the repository's standards | author | medium | Lint refuses unnamed numbers and files over 300 lines | `pnpm lint` passes with no exception |

## Decision

**three.js, imported when the stage opens, reading a scene file in its own
`ObjectLoader` JSON format.** The private page's procedural scene was run once
and exported. `site/src/assets/stage-objects.json` holds the geometries as their
parameters, the materials, the textures and the lights, with one named group per
gear object. `stage-cables.json` holds the points each cable passes through, and
the site builds the tubes from them, because a cable's length and its highlight
are computed. An adapter owns the renderer, and React hands it one value that
says what to show.

## Consequences

- `+` The stage is data. A moved object is one matrix in one file, and the
  three.js editor opens that file.
- `+` A page without a stage downloads neither three.js nor the scene.
- `-` The scene file is 200 KB of JSON (49 KB gzipped, measured) that no
  reviewer reads line by line.
- `-` Two numbers now hold one fact: a cable ends at a point in
  `stage-cables.json` that has to match the object it plugs into.
- `-` three.js releases break small things at each version. The shadow type the
  private page used no longer exists, so an upgrade needs a look at the render.
- `~` A second venue is a second pair of files and a choice between them, which
  this decision does not design.

## Alternatives considered

### Option A — three.js reading an exported scene file (chosen)

- **Raised by:** operator for three.js, author for the scene file
- **Summary:** export once, load with `ObjectLoader`, drive from one adapter.
- **Strengths:**
  - The render is the one the band saw, with no shape redrawn by hand.
  - The geometry stays parametric, so the file is small.
- **Costs:**
  - A data file large enough to need a tool to edit.
- **Rationale:** it keeps the render and turns the part nobody would review into
  data.

### Option B — port the procedural code to TypeScript (rejected)

- **Raised by:** author
- **Summary:** rewrite the 33 KB of drawing calls as typed modules.
- **Strengths:** each shape can be read and changed in code.
- **Costs:** hundreds of coordinates to name, split over a dozen files.
- **Rejection rationale:** it loses on the repository's standards, where a
  coordinate would need a name nobody would use.

### Option C — react-three-fiber (rejected)

- **Raised by:** author
- **Summary:** describe the scene as React components over three.js.
- **Strengths:** state reaches the scene through props.
- **Costs:** a second dependency on top of three.js, and the same coordinates
  written as props.
- **Rejection rationale:** it loses on weight and solves no need the single
  adapter leaves open.

### Option D — embed the private page in a frame (rejected)

- **Raised by:** author
- **Summary:** show the existing page inside the Gear page.
- **Strengths:** no port.
- **Costs:** the frame keeps its own list, and its data sits outside Pragma.
- **Rejection rationale:** the operator asked for one list shared by account,
  which a frame cannot hold.

## Scores

|  | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ same render | ✗ shapes redrawn by hand | ✗ shapes redrawn by hand | ✗ two lists |
| Nothing loads before the stage opens | ✓ dynamic import | ✓ dynamic import | ✓ dynamic import | ✓ lazy frame |
| The next stage change is small | ✓ one file | ✓ one module | ✓ one component | ✗ another repository |
| The code passes the repository's standards | ✓ data, not code | ✗ unnamed coordinates | ✗ unnamed coordinates | ✓ nothing to lint |

## Implementation pointers

- Spec: `docs/features/pragma/gear-stage-3d/spec/spec.md`
- Plan: none, the spec's *Behaviours* were walked.
- Commit: stamped by `/after-task-kaizen` on merge.
- Files: `apps/pragma/site/src/lib/stage-scene.adapter.ts`,
  `apps/pragma/site/src/assets/stage-objects.json`,
  `apps/pragma/site/src/assets/stage-cables.json`,
  `apps/pragma/domain/stage-plot.core.ts`.
- Related ADRs: none superseded.
