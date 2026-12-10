---
summary: 'A second Vite server built from main in a worktree or archive with symlinked node_modules serves no font, so every text box differs from the branch until server.fs.allow includes the main checkout.'
triggers:
  commands:
    - '\bgit\s+worktree\s+add\b'
    - '\bgit\s+archive\b'
---

# A baseline site from another ref renders in fallback fonts

PR #475's visual validator had to show that a ticket without a poster looks
the same before and after the change. No tool serves a second copy of an app
at another ref, so it checked out `origin/main` with `git worktree add` (and
later `git archive`), symlinked the main checkout's `node_modules`, and ran
Vite on another port.

## What it saw

- The font files resolve through the symlink to the main checkout's
  `node_modules`, which is outside the worktree's root. Vite refuses them with
  `outside of Vite serving allow list` and answers 404.
- `document.fonts` reports Newsreader and Geist as `error`, and the page
  falls back to system fonts. Every text box is a few pixels off the branch's,
  so the first diff reported changes that were only the fonts. It cost the
  agent three attempts (logged at 12:19, 12:37 and 12:50).

## What works

Start the baseline Vite with a config that widens the allow list to the main
checkout, for example a `vite.base.config.ts` that spreads the app's config
and sets `server.fs.allow` to both roots. `server.fs.strict: false` also works
and is broader. Then check `document.fonts` reports every face `loaded` before
the first measurement.

Start that server with `run_in_background` or keep its pid, and stop it by
pid. A `pkill -f "vite --port …"` is refused by `no-broad-kill`, which is what
happened five times in the same run.

## Related

- [`agent-browser-cli-quirks.md`](agent-browser-cli-quirks.md)
- [`../dantotsus/broad-pkill-killed-another-agents-measurement.md`](../dantotsus/broad-pkill-killed-another-agents-measurement.md)
