---
date: 2026-12-27
introduced-at: implementation
detected-at: ci
severity: low
related-pr: '#622'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/browser/chromium.setup.ts, .oxlintrc.json]
time-to-detect: hours
tags: [ci, playwright, testing, tooling, visual-validation]
zone: scripts/screens
recurs: none (PR #616 met the same cause and fixed it in one browser suite, without an entry)
---

# Screen check: the score « 10/10 » is 103 px wide on the CI runner instead of 101 px on the session's machine

## User impact

No player saw anything. The pull request was refused for defects that depend on the machine.

| Moment | Seen | Expected |
| --- | --- | --- |
| First CI run of PR #622, 27 December, 18:05 | `covered: text "10/10", 1 of 3 points, by span "+70"` in Borsouvertures at 320 x 568 (job log of run 52149585853) | no defect, as on the machine of the session |
| The same run | `"Prénom ou email" takes 122 px in 120 px` in Pragma | no defect |
| PR #616, the same day, 09:46 | four browser tests of Archipel red in CI and green here (friction log) | the same result on both |

Five jobs of that run were red. Most of their defects, in Last Loop and Talos, had another cause, the fonts of Google the walk could not reach, which `cc712c2d7` removed.

## Causal chain

- CI says that the gain « +70 » covers the end of the score « 10/10 »
  - The score is 103.00 px wide there and 100.88 px here, in the same font file at 36 px (measured with `getBoundingClientRect`)
    - The runner's Chromium rounds each letter to a whole pixel. The browser of the session image is started without that rounding
      - The walk starts Chromium with no word about it

        ```ts
        const browser = await chromium.launch({ args: LAUNCH_ARGUMENTS }); // ❌ nothing on the width of letters
        ```

- Trigger, replayed on `4ef247d0a`, the commit CI refused: `pnpm screens borsouvertures --only '^words, perfect summary$'`
  - as it is, `no defect on 1 screen, 18 measures`
  - with `--font-render-hinting=full` added to `LAUNCH_ARGUMENTS` and nothing else changed, the sentence of CI, word for word

## Root cause of occurrence

*Thought the same page in the same Chromium has the same widths everywhere, actually a letter's width depends on how the browser was started.*

Replay it with two launches and one text. The score at 36 px measures 100.88 px by default here, and 103.00 px with `--font-render-hinting=full`.

The answer was already in the repository. PR #616 had set `--font-render-hinting=none` in `apps/archipel/browser/table-stage.test-utils.ts` eight hours before. It was a constant of one suite, so nothing showed it to who wrote another launch. The shipping session found the flag again at 18:24, and wrote that it was « un réglage standard qui supprime l'arrondi » (transcript). At the merge, seven calls of `chromium.launch` held three different settings.

## Detection failure causes

- **Linter:** `chromium.launch()` is valid code, and no rule knew that the repository has a setting for it.
- **Local validation:** the walk was clean on every run, because the image's browser does not round. A second run on the same machine repeats the same belief.
- **Review:** eleven technical rounds ran on that same image.
- **CI:** it caught the defect, on its first run, at the end. The workflow runs on a pull request, and this one opened after ten of the eleven rounds.

## Countermeasure

`launchChromium` of `scripts/browser/chromium.setup.ts` starts the browser of the walk, of its tests, of the browser suite of Archipel, of the dashboard check, of the task-speed run and of the screenshots of borso.fr. It holds the letter widths and the system fonts, and a caller only adds its own flags.

## Eradication

**Type:** DevX check (level 2). One function owns the settings, and the linter refuses `chromium` from `playwright` everywhere else, in the editor, at the commit and in CI.

**Reference:** the commit adding this file, with `071e1e146` of the same pull request.

```diff
-  const browser = await chromium.launch({
-    args: LAUNCH_ARGUMENTS,
-    env: { ...process.env, FONTCONFIG_FILE: SYSTEM_FONTS },
-  });
+  const browser = await launchChromium(LAUNCH_ARGUMENTS);
```

**Proof it can fail:** the rule named the two files still importing it while this was written.

```text
apps/pragma/browser/band-phone.test-utils.ts:8:31: error eslint(no-restricted-imports): 'chromium' import from 'playwright' is restricted. help: Launch Chromium with launchChromium of scripts/browser/chromium.setup.ts, so a text has the same width here and on the CI runner.
```

**Similar instances:** `grep -rn "chromium.launch\|launchPersistentContext" apps scripts --include=*.ts --include=*.mjs` finds the launcher and one launch in `apps/pragma/browser/band-phone.test-utils.ts`. That one reads stored records, measures no text and keeps its profile across restarts, so it carries its reason on the line. `agent-browser` starts its own browser and is not covered.
