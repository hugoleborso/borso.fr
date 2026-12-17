---
date: 2026-12-16
introduced-at: implementation
detected-at: operator-deploy
severity: low
related-pr: '#510'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/pragma/site/src/components/atoms/ButtonAnchor.tsx, apps/pragma/site/src/components/atoms/button.types.test.ts]
time-to-detect: 6 hours, the operator's next look at the screenshots
tags: [pragma, frontend, typescript, design]
zone: apps/pragma/site/src/components/atoms/ButtonAnchor.tsx
recurs: none (the Connect yours link of 03-typing was a link styled by hand, refused since by `no-restricted-imports`; this one went through the atom built for it)
---

# The anchor button that took no icon

## User impact

A visitor of pragma's concert page got a Google Calendar button with no logo,
on the first version of PR #510 (measured, the screenshots the shipping
session sent at 19:22 UTC on 2026-12-15).

| | Seen | Expected |
| --- | --- | --- |
| Concert page, bottom bar | "Google" or "Google Agenda", text only | The Google logo beside its name, as every other pragma button carries its icon |

The operator answered at 01:12 with « Insta aussi icone obligé » and « Note
dans le kaizen / dans borso que les icones c'est important ».

## Causal chain

- The Google button shipped with text only.
  - Why? The session drew it with `ButtonAnchor` and passed `mark={null}`
    (commit `4f8258e2`, `ConcertSignUpCard.tsx`).
    - Why did that compile? `ButtonAnchor` typed its icon slot as any React
      node, `null` included:

      ```tsx
      export interface ButtonAnchorProps extends ButtonVariantProps {
        readonly href: string;
        readonly mark: ReactNode;
      ```

    - Why `ButtonAnchor`? It is pragma's only button atom for an external
      `href`. `Button` and `ButtonLink`, which require `icon`, take an action
      or a route.

## Root cause of occurrence

*Thought an icon slot typed `ReactNode` asked for an icon, actually `ReactNode`
includes `null`, so the slot was optional in all but name.*

`@types/react@19.3.3` `index.d.ts:436` defines `type ReactNode = | ReactElement
| string | number | bigint | Iterable<ReactNode> | ReactPortal | boolean | null
| undefined | …` (read this sweep).

## Detection failure causes

- **Typing:** `button.types.test.ts` pinned `Button`, `ButtonLink` and
  `IconButton`, and no test named `ButtonAnchor`, so its optional icon was
  never asked about.
- **Review:** the spec of the first version asked for a Google link and said
  nothing about its logo, so both validators had no row to fail.
- **Standards:** `docs/standards/05-frontend-architecture.md` said a label
  must not repeat its icon, and nowhere that a control needs one.

## Countermeasure

PR #510's second version replaced the button with an Agenda menu whose
entries each carry their icon, and drew the Instagram link with its logo
(`9a21a117`). Visual validation passed 23 checks on it.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the commit adding this file.

```diff
-  readonly mark: ReactNode;
+  readonly mark: JSX.Element;
```

`button.types.test.ts` pins it: a `ButtonAnchor` whose `mark` is `null` is a
type error. `docs/standards/05-frontend-architecture.md` now says a new
button, link drawn as a button or menu entry carries its icon, and a brand
its logo, which is what the operator asked to be written down.

**Proof it can fail:** with `mark` put back to `ReactNode`, `tsc --noEmit` in
`apps/pragma` reports one error in `button.types.test.ts`, the unused
`@ts-expect-error` (measured, this sweep).

**Similar instances:** `grep -rn 'ReactNode' apps/*/site/src/components/atoms/*Button*.tsx`
finds `children` slots only. Pragma's `Menu` entries already require `icon:
IconName` (`Menu.tsx:15`, `Menu.tsx:22`). The button atoms of banana-rush and
last-loop-lepin take no icon at all. Requiring one there changes what their
players see, so it waits for the operator's call on those apps.
