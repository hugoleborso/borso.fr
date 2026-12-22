# ADR-2026-12-21T1115: Draw the Archipel lobby QR code with qrcode.react

- **Status:** proposed
- **Date:** 2026-12-21
- **Deciders:** hugoleborso
- **Tags:** archipel-core-game, front-end

## Context

The approved host lobby artboard `A-salon-hote` puts a « code QR » button beside « Partager le lien ». A friend at the same table scans it and lands on the invite link, with no message app in between. Visual validation found the button missing (row 05 of `docs/features/archipel/core-game/validation/visual-validation-2026-12-21-1020.md`). Archipel has no QR encoder (measured: `grep -i qr apps/archipel/package.json` found nothing before this change). Encoding a QR code means Reed-Solomon error correction, mask selection and version sizing. The lobby must draw the code with a weak signal, so the code has to be drawn on the phone. The repository already ships `qrcode.react` 4.2.0 for Pragma, chosen twice (ADR-2026-08-26T1739 and ADR-2026-11-27T1426), and the lockfile already resolves it (measured: `ls node_modules/.pnpm | grep qrcode` prints `qrcode.react@4.2.0_react@19.3.1`).

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | The host shows a code a friend scans to join, as the artboard draws it | The lobby sheet renders an `svg` of the invite link with the network off |
| Encoding stays correct without us | author | high | A wrong mask or version gives a code phones refuse | Which package owns the encoder |
| Adds nothing new to the repository | author | medium | Every new package is one more thing to keep up to date | Whether the lockfile gains a new package or only a new importer |

## Decision

**`qrcode.react` 4.2.0, through its `QRCodeSVG` component.** It is already in the repository and in the lockfile, it returns React SVG elements with no canvas and no request, and it has no runtime dependency of its own.

## Consequences

- `+` The code draws offline from the page's own origin, so a preview encodes its own address.
- `+` The encoder lives upstream, and the repository keeps one QR library for every app.
- `-` Archipel takes one more dependency, quiet upstream since its 4.2.0 release of 11 December 2024 (ADR-2026-11-27T1426).
- `-` The SVG carries only two colours, so a code with the Archipel emblem in its centre would need another library.
- `~` The lockfile gains one importer line for `apps/archipel`, and no new package.

## Alternatives considered

### Option A: qrcode.react (chosen)

- **Raised by:** author
- **Summary:** The React component Pragma already uses, rendering `<svg>` paths from the link.
- **Strengths:**
  - Draws the artboard's code offline.
  - Already resolved in the lockfile.
- **Costs:**
  - One dependency line in `apps/archipel/package.json`.
- **Rationale:** It wins on all three criteria.

### Option B: the qrcode package (rejected)

- **Raised by:** author
- **Summary:** The `qrcode` package returns an SVG string or a PNG data URL.
- **Strengths:** Widely used, and its encoder lives upstream.
- **Costs:** A new package in the lockfile, and a string that needs `dangerouslySetInnerHTML` or an `<img>` built in a promise.
- **Rejection rationale:** It loses on "adds nothing new to the repository". ADR-2026-08-26T1739 already rejected it for Pragma on the React style.

### Option C: hand-written encoder (rejected)

- **Raised by:** author
- **Summary:** Implement QR version, mask and Reed-Solomon in a `.core.ts` file.
- **Strengths:** No dependency.
- **Costs:** Several hundred lines of encoding logic held at 100% coverage and mutation.
- **Rejection rationale:** It loses on "encoding stays correct without us". No weight shift flips it while a maintained encoder is already installed.

### Option D: do nothing (rejected)

- **Raised by:** author
- **Summary:** The host keeps « Partager le lien » and the five-letter code read aloud.
- **Strengths:** No dependency.
- **Costs:** The lobby differs from the approved artboard, and a friend at the table types the code by hand.
- **Rejection rationale:** It loses on the operator's criterion, since the artboard is the approved reference for every screen.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ the sheet draws the artboard's code | ✓ the same code | ✓ the same code, once written | ✗ no code to scan |
| Encoding stays correct without us | ✓ upstream owns it | ✓ upstream owns it | ✗ we own every mask and version | ✓ nothing to encode |
| Adds nothing new to the repository | ✓ already in the lockfile | ✗ a new package | ✓ no package | ✓ no package |

## Implementation pointers

- Spec: `docs/features/archipel/core-game/spec/spec.md`, the mockups line of the Result section
- Plan: `docs/features/archipel/core-game/plan/plan.md`, row Q.O.D. mockup choices
- Commit: not committed yet
- Files: `apps/archipel/site/src/components/organisms/LobbyScreen.tsx`
- Related ADRs: ADR-2026-11-27T1426 and ADR-2026-08-26T1739, which chose the same library for Pragma
