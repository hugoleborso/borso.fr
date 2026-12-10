---
summary: 'A force-graph canvas exposes no node list or hit radius to agent-browser, so a node count, a label cut or a pointer radius is held by a core test, not a screenshot (measured 2026-12-08).'
triggers:
  paths:
    - 'apps/talos/site/src/lib/around-*'
    - 'apps/talos/site/src/components/organisms/AroundView.tsx'
---

# A canvas graph cannot be counted from the browser

Measured on 2026-12-08, during the visual validation of the Talos graph
rebuild (rows 63, 69, 73, 79 and 91 of
`docs/features/talos/pwa-redesign-rest/validation/visual-validation-2026-12-08-1042.md`).

- The graph draws on one `<canvas>`. The accessibility tree and the DOM hold
  no node, label or hit area.
- An alpha-blob scan of a screenshot undercounts faded nodes, because nodes
  drawn at 16 % opacity overlap. It found 6 of 11 and 17 of 22.
- The pointer radius of a node is a number passed to force-graph. A tap at a
  node's centre selects it, which proves nothing about the radius.
- The local seed has no title past 26 characters and no topic with more than
  three people, so label cuts and « +N » never render.

Assert these in the `.core.ts` tests that compute them. Record the screen row
as UNVERIFIABLE with a link to this entry. To see a label cut or « +N »
rendered, add a seed row that needs it first.
