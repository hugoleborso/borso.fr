# ADR-2026-12-27T1813: Every site ships its own fonts, from @fontsource for the three that asked Google

- **Status:** proposed
- **Date:** 2026-12-27
- **Deciders:** hugoleborso
- **Tags:** every-screen-in-one-command, frontend, quality

## Context

`pnpm screens` opens each built site with no access to another host, so the result does not depend on the network. Last Loop Lépin, Talos and borso.fr loaded their fonts from Google. They were measured in the fallback font of the machine. The first CI run of [every-screen-in-one-command](../features/meta/every-screen-in-one-command/spec/spec.md) named 10 defects in Last Loop that no user has, because the fallback font of the runner is wider than the one of the machine that passed. Four other sites already ship their fonts from `@fontsource`. Borsouvertures and Skull King ship font files kept in their own folders.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | author | high | A repair of the check must not redraw three sites | The width of one line of text in each weight, in the font Google serves and in the one shipped |
| Same measure on every machine | author | high | A defect blocks a pull request, so a false one stops the work | The walk on this machine and on a CI runner |
| The page measured is the page shipped | author | medium | A cut letter depends on the font | Which font the walk draws |

## Decision

**Every site ships its own fonts, and Last Loop Lépin, Talos and borso.fr take them from `@fontsource`.** Borsouvertures and Skull King keep their files. It is the only option where the walk draws the font the user reads, on every machine and without the network. The command now names a font or a stylesheet asked from another host as a defect, so the cause cannot come back.

## Consequences

- `+` The walk measures the three sites in their real fonts. All three are clean.
- `+` Three sites send no request to Google for their fonts. The privacy page of Last Loop says so.
- `+` The service worker of Talos loses its cache for the hosts of Google, because its asset cache already keeps the files of the site.
- `-` 10 packages join the lockfile, where Cormorant Garamond already was, and a new weight needs its own import.
- `-` The site serves the files itself, on its own CloudFront.
- `~` Version 6 of these packages was less than 7 days old, so the versions are 5.3.1 and 5.3.2 (`docs/standards/13-dependencies.md`).

## Alternatives considered

### Option A — ship the fonts from @fontsource (chosen)

- **Raised by:** author
- **Summary:** Each entry point imports the weights its site used, under the same family names.
- **Strengths:**
  - One line of text at 40 px differs by at most 0.3 px in any weight, and is the same in most.
  - No network in the walk.
- **Costs:**
  - 11 packages, licence OFL-1.1, from 10,234 downloads a week (Major Mono Display) to 7,207,910 (IBM Plex Mono).
- **Library threshold** (`docs/standards/13-dependencies.md`), the same for the 11 packages:
  - Version age: published on 2026-12-06 or 2026-12-12.
  - Maintained: last release in December 2026.
  - Source: public, `fontsource/font-files`.
  - Install script: none, and no dependency of their own.
  - Vulnerabilities: `pnpm audit` names none of them.
- **Rationale:** It passes the three criteria.

### Option B — let the walk reach Google (rejected)

- **Raised by:** author
- **Summary:** The command opens two hosts, and the sites stay as they are.
- **Strengths:** No change in the sites.
- **Costs:** Each run depends on a server that is not ours, and measures the fallback font when it answers late.
- **Rejection rationale:** It loses on the same measure on every machine.

### Option C — do nothing (rejected)

- **Raised by:** author
- **Summary:** The three sites stay measured in a fallback font.
- **Strengths:** No work.
- **Costs:** The CI refuses Last Loop for 10 defects that exist on the runner alone, and a real cut in the real font is missed.
- **Rejection rationale:** It loses on two criteria out of three.

## Scores

|             | Option A | Option B | Option C |
|---|---|---|---|
| Does it change the app for its users | ✓ at most 0.3 px on a line of 40 px | ✓ nothing changes | ✓ nothing changes |
| Same measure on every machine | ✓ the files are in the build | ✗ it depends on an answer from Google | ✗ 0 defects here, 10 on the runner |
| The page measured is the page shipped | ✓ the same files | ✓ when Google answers | ✗ a fallback font |

## Implementation pointers

- Spec: `docs/features/meta/every-screen-in-one-command/spec/spec.md`, behaviour 9
- Files: `apps/last-loop-lepin/site/src/main.tsx`, `apps/talos/site/src/main.tsx`, `apps/borso-fr/site/src/main.tsx`, `apps/borso-fr/site/src/12-travaux/main.tsx`, `scripts/screens/walk-screens.ts`
- Related ADRs: ADR-2026-12-26T1931 (builds on)
