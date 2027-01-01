# 08. Styling

## Rule

Component styles are Tailwind utility classes written on the JSX element. Each
application has exactly one CSS file, which declares design tokens in a
Tailwind version 4 `@theme` block, and it holds nothing else.

## Reason

The CSS cascade across many files is hard to review, because specificity fights,
dead rules, and selector drift are all invisible in a diff. A Tailwind class
sits on the element it styles, so a reviewer reads the styling and the structure
together.

Deleting a component also deletes its styles, which does not happen when the
styles live in a separate file that nobody remembers to clean up.

## What is banned

CSS modules are banned. Styled components are banned. An `import './Foo.css'`
line beside a component is banned. A global `.classname { … }` rule is banned.

The one exception is a library that renders its own DOM, where there is no JSX
element to carry a utility. Leaflet is the case: it builds its tiles, its zoom
bar and its attribution itself. Write those rules inside a marked region that
names the library and the reason, the same shape an `eslint-disable-next-line`
takes, so a reviewer reads the claim next to the code:

```css
/* @third-party-dom leaflet: renders its tiles into DOM it owns, so no JSX
   element exists to carry a utility class. */
.course-map .leaflet-tile {
  filter: brightness(0.92);
}
/* @end-third-party-dom */
```

The region exempts class selectors and nothing else. An element rule inside it
still has to be layered, because that rule is about the cascade rather than
about who owns the DOM.
A second CSS file in an application is banned.

## Design tokens

The single CSS file declares the palette, the fonts, and the spacing scale
inside `@theme`, and Tailwind version 4 turns each variable into a utility
automatically, so a token named `--color-surface-raised` becomes
`bg-surface-raised` and `text-surface-raised`.

```css
/* site/src/styles/tokens.css */
@import 'tailwindcss';

@theme {
  --color-surface: oklch(98% 0.005 250);
  --color-surface-raised: oklch(100% 0 0);
  --font-display: 'Instrument Serif', serif;
}
```

When a design bundle exists, copy its named CSS variables into `@theme`
unchanged, so the names in the design and the names in the code stay the same.

## Variants

A component with more than two visual variants uses `cva` from
`class-variance-authority`, or a frozen record keyed by the prop union as the
`atom-lookup-variants` blueprint shows. Both make the variants one typed table.
An app that does not depend on `class-variance-authority` uses the record,
because adding the dependency is an ADR decision.

```ts
const buttonVariants = cva('inline-flex items-center rounded-md font-medium', {
  variants: {
    variant: {
      primary: 'bg-accent text-accent-foreground hover:bg-accent/90',
      ghost: 'bg-transparent hover:bg-surface-raised',
      danger: 'bg-danger text-danger-foreground',
    },
    size: { small: 'h-8 px-3 text-sm', medium: 'h-10 px-4' },
  },
  defaultVariants: { variant: 'primary', size: 'medium' },
});
```

Conditional class composition goes through `clsx`, and building a class name by
string concatenation is banned, because Tailwind cannot see a class it did not
find in the source.

## Class order

Write classes in the order layout, box, typography, colour, state, and
responsive prefix, so that a long class list stays scannable.

```tsx
<button className="flex items-center gap-2 h-10 px-4 text-sm font-medium bg-accent text-white hover:bg-accent/90 lg:h-12">
```

## Large text is a share of the screen

`packages/shared/styles/type-scale.css`, which each `tokens.css` imports, makes
every size of 20 px or more shrink with a screen narrower than 375 px. A line
that fits at 375 px with a little room then fits on a narrower screen. Use `text-xl` to `text-9xl`,
or `type-26` for a size the scale lacks. Keep no size for a
narrow phone, such as `narrow:text-sm`, which shrinks a large text twice. Smaller
text keeps its size, because it wraps. One that holds on one line in a tight box is
`min(15px, 4vw)` too.

## A large text never leaves its box

`keepLargeTextInItsBox` runs in each `main.tsx`. It measures each text of 17 px or more
against every box around it, up to the first that cuts or scrolls, and shrinks the ones that stick out, down to half of their size. So write
the size of the design and nothing for a tight column: a longer text, a wider font or a
narrower column is measured again. A text that scrolls sideways, ends in dots or has a
size the code computes is left alone. A smaller text wraps, or copies
`@Blueprint atom-text-sized-by-its-box`.

## Mobile comes first

Write the unprefixed classes for the 375 pixel layout, and add `sm:`, `md:`,
and `lg:` for wider screens. See
[05. Front end architecture](./05-frontend-architecture.md).

## Enforced by

- `stylesheet-contents` rejects a fixed size of 20 px or more, in a class
  such as `text-[26px]` and in a `--text-*` token.
- `gate:screens` names a text wider than its box, on the six sizes, even when it
  touches nothing.
- `oxlint:borso/no-component-css-imports` rejects an import of a `.css` file
  from anywhere other than the application entry point.
- `oxlint:borso/no-string-concatenated-class-names` rejects a template literal
  in a `className` attribute and points at `clsx`.
- `oxlint:borso/no-circle-in-non-uniform-svg` rejects a `<circle>` inside an SVG
  that scales unevenly, where it renders as an ellipse.
- `oxlint:borso/no-flex-one-in-auto-height-dialog` rejects `flex-1` on a child of
  a column inside a `dialog` that declares no height of its own. `flex-1` is
  `flex: 1 1 0%`, and a percentage basis in a container whose height comes from
  its content resolves to zero on an engine that follows the specification —
  Blink draws it anyway, WebKit does not, so the dialog reaches a phone as a
  bare title bar. `flex-auto` starts from the content instead. The rule stays
  quiet on a dialog carrying `h-dvh` or `h-[85vh]`, and on a `flex-1` inside a
  row, where the main axis is the width the dialog already has.
- `oxlint:borso/no-scroll-container-on-main` rejects an `overflow-auto` or
  `overflow-scroll` class on a `<main>` element. When a page's one list has to
  scroll, the document carries it: a shell that is exactly one screen tall and scrolls inside
  `<main>` still has a window iOS can scroll to show a focused field, and on an
  installed app that offset can stay after the keyboard closes, lifting the
  shell over an empty band. Scroll areas inside dialogs and scenes are `div`s
  and are not affected.
  borsouvertures scrolls a `div` inside a page locked by `overflow: hidden`
  instead, because iOS lays a `fixed` bar out late after a turn of the phone when
  the page is open edge to edge, as an installed app is.
- `oxlint:borso/fixed-is-pinned` rejects `fixed` in every site. Write `pinned`, from
  `@borso/shared/styles/pinned`, with the same `inset`, `top` or `bottom`. A `fixed`
  element ends at the page's height, minus its own `bottom`, minus
  `visualViewport.offsetTop`. iOS slides the page that way whenever it believes a
  keyboard is open, even one of another app, and `pinned` gives the slide back. The
  rule also rejects a full-width bottom bar without `while-typing:hidden`.
- The offer of a new version takes `--reload-offer-room` at the top of the page. A
  heading that sticks to the page itself, not to a list of its own, is written
  `sticky-to-page` in place of `sticky top-0`.
- `oxlint:borso/no-visual-viewport-in-layout` rejects `visualViewport` and a
  `--visual-viewport-*` class in every site. `visualViewport.height` is the page minus
  the last keyboard iOS announced, never the height of the screen. A sheet alone
  follows the keyboard, through the height React Aria keeps on its overlay.
- `oxlint:borso/no-arbitrary-tailwind-value (pragma/site)` rejects a
  `text-[`, `bg-[`, `rounded-[` or `shadow-[` class and a raw hex, `rgb(`,
  `rgba(` or `hsl(` colour in a class string, a `*_CLASS` constant, a
  `*_CLASS_BY_*` record or a `.variants.ts` table, and a colour set through `style` anywhere but `Avatar`
  and `MemberMark`, the two places a member's stored colour reaches the screen.
  Every value the design uses has a name in `tokens.css`
  ([ADR-2026-10-27T1115](../adr/2026-10-27T1115-pragma-design-system-is-notebook-with-grafts.md)).
- `oxlint:borso/no-one-sided-stripe` rejects a stripe over 2 px wide on one side
  of a box, as a class (`border-l-4`, `border-t-[5px]`) or an inline
  `borderLeft`, and any inline colour set on one side alone. The operator finds
  the look ugly and foreign to every design system here. Say what the colour
  said with a name chip, a swatch or a piece, or frame the box on every side. A
  divider of 2 px or less and a dashed ticket edge pass. The rule is off for
  mois-des-darons, whose text fields stand on a 3 px ink line that its own design
  chose before the rule existed.
- `oxlint:borso/no-vertical-scroll-container` rejects `overflow-auto`,
  `overflow-y-auto`, `overflow-scroll` and `overflow-y-scroll` in every site,
  outside `Sheet` and the files `.oxlintrc.json` lists because they are older
  than the rule. It holds the second of the
  [product invariants](./05-frontend-architecture.md#product-invariants),
  mockups included. A `*_CLASS_BY_*` record is read like a class attribute. An element that holds the screen's one list, on a page that
  does not scroll itself, takes a line-level exception naming the list. A list
  that scrolls inside a page that also scrolls traps the thumb. Remove a file
  from the list when its screen fits.
- `test:design-tokens.utils.test.ts` reads pragma's `tokens.css`, fails on a
  listed text pair under 4.5:1 in either scheme, and compiles every colour,
  text, radius and shadow utility in any string under `site/src`, a lone class
  outside `className` included.
- `script:scripts/gates/stylesheet-contents.gate.ts` fails an application that ships
  more than one `.css` file under its site directory, or whose site reads a
  `--name` nothing declares. It reads that one file and rejects
  a class selector, an id selector other than `#root`, and an element rule
  written outside `@layer`. The last one matters because unlayered CSS outranks
  every utility Tailwind emits, so a top-level `body { … }` silently beats the
  classes on the element it targets.
- `script:scripts/check-tailwind-classes-generate.ts` gives each app's classes,
  `.html` pages included, to the Tailwind that builds the app, with its own
  `tokens.css`. It rejects a class that yields no rule, such as `gap-1.125`, and
  one whose rule a browser drops, such as a `not-` variant of a query with two
  conditions. Tailwind reports neither. It also rejects one that sets a size of
  letters on one side of a width of 400 px or less, as Tailwind reads the
  site's `.ts`, `.tsx` and `.html` files.
- `reviewer` checks that a size in the page's flow is built on `svh`, never
  `dvh`. `dvh` follows Safari's toolbar, which collapses and expands while the
  page scrolls, so an element in the flow sized on it grows and shrinks under
  the user's thumb. `dvh` stays right on a fixed overlay or a sheet that should
  follow the toolbar. Headless Chromium has no such toolbar, so no browser pass
  here catches it; see
  [`docs/dantotsus/a-poster-sized-on-the-toolbar-resized-at-every-scroll.md`](../dantotsus/a-poster-sized-on-the-toolbar-resized-at-every-scroll.md).
- `reviewer` checks that a set of more than two visual variants goes through
  `cva` or a lookup record rather than a conditional expression.
- `reviewer` checks that a visual effect added to an existing screen is made out
  of what that screen already renders, where it can be. An effect drawn over a
  page that already draws something similar is two of that thing, one of them
  fake; see
  [`docs/dantotsus/two-starfields-one-of-them-fake.md`](../dantotsus/two-starfields-one-of-them-fake.md).
