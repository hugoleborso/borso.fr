# ADR-2026-12-25T1820: Check a page on an iPhone simulator run by Appium on a GitHub macOS machine

- **Status:** accepted
- **Date:** 2026-12-25
- **Deciders:** hugoleborso
- **Tags:** iphone-simulator, tooling

## Context

Agents check screens in Chromium on a Linux container with no macOS. Safari on an iPhone differs on layout, on its address bar, on the insets around the camera and on the keyboard, which never opens in the container. Several defects of `docs/dantotsus/` reached a phone because no check here could show them. The operator never tests a preview, so each pull request listed the phone as a gap. An iPhone simulator needs a Mac.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | Safari defects reach phones today | A picture of the page in Safari on iOS |
| It works from a cloud session | operator | high | He asked for a simulator "even in the cloud" | A hosted session starts it and reads the pictures |
| It costs nothing | author | medium | A check that costs is a check that gets skipped | Price for a public repository |
| It taps, types and turns the phone | author | high | The keyboard and the sideways screen are where Safari differs | Steps that a run completes |

## Decision

**Appium with its XCUITest driver, on a GitHub macOS machine, started by hand.** `scripts/iphone.sh` sends a list of steps, and `.github/workflows/iphone.yml` plays them in Safari and returns the pictures. It is the only option that meets all four criteria.

## Consequences

- `+` A session sees the real Safari, its bars and its keyboard, without the operator's computer.
- `+` CI is not slower, because no pull request starts the run.
- `-` A run takes minutes, and GitHub may have no Mac free, so the Chromium checks stay the first filter.
- `-` The run opens public URLs only, and its log and pictures are public.
- `-` Appium and its driver are pinned in the workflow, and a new Xcode on the GitHub image can require a newer pair.
- `~` Appium is installed on the GitHub machine and is no dependency of the workspace.

## Alternatives considered

### Option A — Appium on a GitHub macOS machine (chosen)

- **Raised by:** author
- **Summary:** The GitHub image carries Xcode and iPhone simulators. Appium drives Safari in one.
- **Strengths:**
  - Real taps, the real keyboard, both orientations.
  - Free, because the repository is public.
- **Costs:**
  - Two pinned versions to maintain.
- **Rationale:** It meets every criterion.

### Option B — Bare `simctl` on the same machine (rejected)

- **Raised by:** author
- **Summary:** `xcrun simctl openurl` and `simctl io screenshot`, with nothing to install.
- **Strengths:** No dependency.
- **Costs:** It opens a page and photographs it, and nothing more.
- **Rejection rationale:** It cannot tap, type or turn the phone, so no page behind a sign-in is reachable.

### Option C — AWS Device Farm (rejected)

- **Raised by:** author
- **Summary:** Real iPhones rented by the minute.
- **Strengths:** Real hardware.
- **Costs:** $0.17 per device minute (AWS price page, read 2026-12-25).
- **Rejection rationale:** It costs money, and Safari on its real iPhones was not confirmed.

### Option D — do nothing (rejected)

- **Raised by:** author
- **Summary:** Chromium only, with the phone listed as a gap.
- **Strengths:** Nothing to maintain.
- **Costs:** Safari defects are found by users.
- **Rejection rationale:** It fails the two criteria the operator raised.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Changes the app for its users | ✓ Safari on iOS | ✓ Safari on iOS | ✓ real iPhone | ✗ Chromium |
| Works from a cloud session | ✓ workflow dispatch | ✓ workflow dispatch | ✓ AWS API | ✓ nothing to start |
| Costs nothing | ✓ public repository | ✓ public repository | ✗ $0.17 a minute | ✓ |
| Taps, types and turns the phone | ✓ all three | ✗ none | ✓ through Appium (not measured) | ✗ no keyboard |

## Implementation pointers

- Files: `scripts/iphone.sh`, `.github/workflows/iphone.yml`, `scripts/browser/iphone-run.ts`, `scripts/browser/iphone-steps.core.ts`
