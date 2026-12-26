---
summary: 'To compare an app with another ref, add a worktree at that ref, run its own `scripts/ensure-installed.sh worktree`, then its own `scripts/dev-server.sh start <app> --built`. With symlinked `node_modules`, Vite serves no font and every text box differs.'
triggers:
  commands:
    - '\bgit\s+worktree\s+add\b'
    - '\bgit\s+archive\b'
    - '\bgit\s+checkout\s+(?!HEAD\b)\S+\s+--\s+\S*apps/'
---

# A baseline site from another ref renders in fallback fonts

A validator often has to show that a screen looks or behaves the same before
and after a change. Serve the other ref beside the branch:

```
git worktree add --detach <work_dir>/base <sha>
<work_dir>/base/scripts/ensure-installed.sh worktree
<work_dir>/base/scripts/dev-server.sh start <app> --built
```

It prints its own URL, and has its own ports and database. On borsouvertures the
install took 4 s and the start 14 s, and `document.fonts` reported its faces
`loaded` (measured on PR #596's sweep). Stop it with the same script and
`stop <app>`, then drop it with `git worktree remove --force <work_dir>/base`.

## What goes wrong otherwise

- **The base's files checked out over the branch's.** On PR #596 a reviewer
  swapped them in and back. Two hooks refused its calls, and a
  running Vite can hold two copies of an edited module, see
  [`a-page-script-that-imports-src-drives-a-second-copy.md`](a-page-script-that-imports-src-drives-a-second-copy.md).
- **A worktree whose `node_modules` is a symlink.** On PR #475 the font files
  resolved to the main checkout, outside the worktree's root. Vite answered 404
  with `outside of Vite serving allow list`, the page fell back to system
  fonts, and the first diff reported changes that were only the fonts.

## Related

- [`a-worktree-with-borrowed-node-modules-builds-the-main-checkout.md`](a-worktree-with-borrowed-node-modules-builds-the-main-checkout.md)
