# ADR-2026-12-15T1400: last-loop-lepin date pickers come from React Aria Components

- **Status:** accepted
- **Date:** 2026-12-15
- **Deciders:** Hugo
- **Tags:** last-loop-lepin, edition-2027-registration-and-live, front-end, dependencies

## Context

last-loop-lepin has five date and time fields: the edition start and end, the registration opening, the runner's birth date and the punch correction time. They were native inputs. Row 33 of the spec kept them native and restyled them. The operator then found the native control still ugly on Chrome and asked on 2026-12-15 to draw the pickers ourselves ("redessiner toi même les date pickers plutôt que d'utiliser ce composant natif notoirement moche"), which is row 36. The values the forms exchange (`YYYY-MM-DD`, `YYYY-MM-DDTHH:mm`, `HH:mm`) must not change, and the end must still follow the start (row 34). A new dependency is an ADR decision under CLAUDE.md.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | The operator wants one look on Chrome and Safari, drawn by the site | Screenshots at 375 and 1280 px, light and dark, fr and en |
| Keyboard, focus and screen reader behaviour | author | high | Organisers type dates on a laptop; a picker that loses focus or dismissal breaks the form | React Aria's segments and popover, checked by the render tests and a real tap |
| Locale rules (French week on Monday, 24 h clock) | operator | medium | Row 36 names both | Render test and screenshots |
| Weight and upkeep | author | medium | Every page that imports a form loads it, and one developer maintains it | `esbuild --minify`, React external, `gzip -9` |

## Decision

**React Aria Components (`react-aria-components` 1.23.0, `@internationalized/date` 3.12.4), the versions pragma already resolves.** The operator chose it on 2026-12-15, answering "J'ajoute react-aria-components à last-loop-lepin pour dessiner les date pickers ?" with "Oui react-aria". `DatePicker`, `Calendar` and `TimeField` own the segments, the keyboard, the popover and the locale rules. The site's Tailwind classes own the look.

## Consequences

- `+` One drawn picker looks the same on Chrome and Safari, in both themes (measured, screenshots of this change).
- `+` The French calendar starts on Monday and both locales use a 24 h clock with no code of ours (measured, render test).
- `+` The same versions as pragma, so the lockfile carries one copy of each package.
- `-` Phones lose their native wheel and calendar picker. A tap on a segment opens the numeric keyboard, and the calendar is the site's popover.
- `-` About 78 KB gzipped of JavaScript for the parts imported, locale strings included (measured, `esbuild --minify` with React external, `gzip -9`).
- `~` The English field reads its locale as `en-GB`, not the bare `en` the site uses elsewhere, so it reads day, month, year with weeks from Monday, as spec row 36 asks (measured, `date-picker-value.utils.test.ts`).

## Alternatives considered

### Option A — React Aria Components (chosen)

- **Raised by:** operator
- **Summary:** Adobe's unstyled date components, styled with Tailwind through data attributes, as pragma does since ADR-2026-11-03T1438.
- **Strengths:**
  - Segments, popover dismissal, focus return and locale week start come built in.
  - Ships no look, so the fields keep the bottom border, mono font and height of the other inputs.
- **Costs:**
  - About 78 KB gzipped (measured).
- **Rationale:** The operator's choice, and the only option that is both drawn by the site and maintained elsewhere.

### Option B — The native input, restyled (rejected)

- **Raised by:** author
- **Summary:** Spec row 33. Keep `<input type="date|datetime-local|time">` with a shared class and `color-scheme`.
- **Strengths:** No dependency. Phones keep their native picker.
- **Costs:** Chrome draws its own picker and calendar, which no CSS reaches.
- **Rejection rationale:** Loses on the first criterion. The operator saw it on Chrome and called it ugly, which is why row 36 replaces row 33.

### Option C — A hand-rolled picker (rejected)

- **Raised by:** author
- **Summary:** Write the segmented field and the calendar popover in the app.
- **Strengths:** No dependency, every pixel ours.
- **Costs:** Re-implements keyboard segments, focus management, popover dismissal and locale week start, the kind of primitive pragma's dantotsus show breaking after it ships.
- **Rejection rationale:** Loses on keyboard and focus behaviour and on upkeep. The operator chose Option A.

## Scores

|             | A React Aria | B native restyled | C hand-rolled |
|---|---|---|---|
| Does it change the app for its users | ✓ one drawn look | ✗ Chrome's own picker stays | ✓ one drawn look |
| Keyboard, focus, screen reader | ✓ built in | ✓ the browser's | ✗ ours to write and test |
| Locale rules | ✓ from the locale | ✓ from the browser | ✗ ours to write |
| Weight and upkeep | ✗ about 78 KB gzipped | ✓ none | ✗ code to maintain |

## Implementation pointers

- Spec: `docs/features/last-loop-lepin/edition-2027-registration-and-live/spec/spec.md`, row 36
- Plan: none for row 36, the spec row stands alone
- Commit: stamped by /after-task-kaizen on merge
- Files: `apps/last-loop-lepin/site/src/components/molecules/DatePickerField.tsx`, `apps/last-loop-lepin/site/src/components/molecules/TimeOfDayField.tsx`, `apps/last-loop-lepin/site/src/components/molecules/date-picker-value.utils.ts`
- Related ADRs: ADR-2026-11-03T1438 (pragma adopts React Aria Components)
