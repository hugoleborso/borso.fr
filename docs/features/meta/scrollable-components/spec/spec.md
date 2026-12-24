# Scrolling belongs to marked components

## Goal

The operator never has to repeat that a screen scrolls. A pull request that makes a screen scroll anywhere but in a component marked scrollable turns red. The next site starts from pieces that already hold the rule.

The operator set the shape on 2026-12-24: a component is marked scrollable, a component test proves that an unmarked one does not scroll, and one test over every screen proves that only marked components scroll. The same day he chose that a failing screen blocks the pull request.

## Data shape

- `ScrollKind = 'list' | 'text' | 'field' | 'short-phone'`, in `packages/shared/interface/`. `list` is one list of the same elements. `text` is a text opened on purpose. `field` is a text field that scrolls inside itself. `short-phone` is a frame that scrolls only on a screen under 667 px high.
- The mark is the attribute `data-scrolls="<ScrollKind>"`. A shared style sheet gives the vertical scroll to the marked element. Without the mark nothing scrolls, so the mark cannot be forgotten or lie.
- `DesignSystem` names the pieces every application has under the same name and the same props: `ScrollList`, `TextViewer` and `Sheet`. An application without a sheet or a viewer declares it absent. Each keeps its own look. `apps/<app>/site/src/components/design-system.setup.ts` exports it.
- `ScreenWalk` lists, per application, the screens to open: a path, the state it needs, the sheets to open on it, and the routes left out with their reason. It lives in `apps/<app>/test/`.

## Behaviour

1. An element scrolls down only through `data-scrolls`. The lint rule `no-vertical-scroll-container` refuses every overflow class or style that scrolls down, with no exception on the line. The exceptions on the branch's base are gone.
2. `data-scrolls` is written only in an atom or a molecule. An organism or a route composes `ScrollList`, `TextViewer` or `Sheet`.
3. A `Sheet` does not scroll. Its content fits, or holds one `ScrollList`. Its title and its buttons stay in view.
4. A `short-phone` frame does not scroll on a screen 667 px high or more.
5. One shared test runs over the `DesignSystem` of each application in a real Chromium, at 375 by 667 and 1280 by 720, with a short and a very long content. An unmarked piece never scrolls. A marked one scrolls when its content is long, and its last element can be reached.
6. One shared test opens every screen and sheet of `ScreenWalk` in a real Chromium at both sizes, with the seeded data and again with every name at 60 characters and every note at 500. It fails when the page scrolls, when anything unmarked scrolls down or sideways, or when a `list` holds something else than one list. The message names the application, the screen, the size, the element and both measures.
7. A route the application declares and `ScreenWalk` does not name fails the same test. So does a walk whose screen shows the sign-in or an error instead of the screen.
8. Both tests run in CI for each application the pull request changes, each within ten minutes, and block it. A pull request that changes no site runs neither.
9. The walk of behaviour 6, run on Pragma's site as it was at `0946b2e47`, fails on the account, song, song edit and new song screens. This is the proof that it sees what it is for.
10. A blueprint exists for the scrolling list, the text viewer, the sheet and the design system file.
11. The interface text limit of 80 characters holds over every catalogue and not only over the texts a change touches. The rules of a game, opened in a viewer, join the listed exceptions.
12. No screen loses a data, an action or a look. What scrolled in a list still does.

## What the existing design systems say

Read on `001fb2786`.

- All nine applications split their components in atoms, molecules and organisms, with the same lint rules.
- Of the 42 written exceptions, nearly all are one list or one text viewer, so the marks above cover them. Two in Archipel exist for phones under 667 px high.
- The sheets of Mois des darons, Pragma and Skull King scroll without a written exception, because the lint rule leaves out files with that name. They are the pieces behaviour 3 changes.
- Only Skull King and Talos have a list component of their own. The others write the scroll at each place.

## Out of scope

- One look for every application.
- The other pieces, such as buttons and fields, under one name. They follow if this contract holds.
- Whether a text is useful. A reviewer judges it.
- Cut and overlapping text. The walk is where that measure would go, and it needs a prototype for its false alarms first.
