---
date: 2026-08-20
introduced-at: apps/*/site/src/styles/tokens.css
detected-at: styling
severity: medium
related-pr: https://github.com/hugoleborso/borso.fr/pull/76
fix-commit: n/a (each stylesheet is already written around these)
tags: [tailwind, css, design-tokens, preflight, vendor-quirk]
summary: 'Tailwind v4 fails quietly: `@theme` blocks collapse into `:root`, a `var()` in `@theme` resolves there, a bare-word variant compiles to nothing, preflight resets dialogs and buttons, talos''s `--color-*: initial` makes `white` and `black` generate nothing, and `light-dark()` ships unlowered unless the build reads the shared browser floor.'
triggers:
  paths:
    - 'apps/*/site/src/styles/tokens.css'
    - 'apps/talos/site/src/components/**'
    - 'apps/*/vite.config.ts'
---

# Tailwind v4: what `@theme` does to a stylesheet, and what preflight does to a page

Every application here bridges its design tokens to Tailwind through a single
`@theme` block in `src/styles/tokens.css`. Five properties of v4 shape how those
files are written, and none is visible from the file itself.

## `@theme` blocks collapse into `:root`, so a second one overrides the first

Tailwind v4 unwraps every `@theme` block into the top of `:root`. Two of them
therefore **collapse**, and the second simply wins — unconditionally, even when
it is nested inside a `@media` query, because the nesting does not survive the
unwrapping.

So a dark-mode override must **not** be written as a second `@theme` inside a
media query. It goes on a bare `:root` inside that query instead. Written the
other way, `pragma`'s cream paper would never have reached a single user.

## A variable outside a Tailwind namespace gets no utility

`--color-x` becomes `bg-x` / `text-x` / `border-x` automatically because
`--color-` is a namespace Tailwind knows. A variable that is not in one —
a tiled SVG filter, say — gets **no utility at all**, and has to be read back
explicitly:

    bg-[image:var(--grain-apex)]

That is why `borso-fr`'s grain and glow tokens look different from its colours.

## The class scanner decides which variables ship

`@theme static` exists because the scanner does not treat
`bg-[image:var(--x)]` as a utility that pulls `--x` in. Without `static`, the
variable is scanned away and the arbitrary value resolves to nothing.

The same scanner rule applies to keyframes: an animation started from an
**inline `animation` shorthand** — because each element carries its own delay,
for instance — is never seen as a utility, so Tailwind pulls in no keyframes
for it. `borso-fr`'s `inkbloom` is declared outside `@theme` for exactly this.

## Preflight zeroes things the browser was relying on

- **Every element's margin.** A modal `<dialog>` is centred by the user agent's
  own `margin: auto`, so preflight decentres it. `m-auto` on the dialog is what
  puts it back.
- **A button's cursor.** Preflight leaves the default arrow, which is why every
  application's stylesheet carries a `button { cursor: pointer }` base rule.
- **The file input's button chrome.** Without it, `Choose file` renders as bare
  text.

## Two utilities writing the same property resolve by stylesheet order

Not by their order in the `class` attribute. So a base class that a variant is
meant to override is a coin toss, and no variant table in this repository ever
repeats a declaration another one sets. See
[`08-styling.md`](../standards/08-styling.md).

## Tailwind v4 fails quietly in two places

_Merged from `tailwind-v4-theme-and-preflight-traps.md` on 2026-10-10, when every entry gained a trigger._

Both observed on borso.fr in PR #63, a day apart, and both cost a debugging
round because the failure mode is identical: the build succeeds, no warning
appears anywhere, and the rule you wrote simply does not exist.

### 1. A `var()` inside an `@theme` entry resolves against `:root`

The intent was one animation whose duration differs per element — ninety-six
streaks each flying at their own speed:

```css
@theme {
  --animate-warp-streak: warp-streak var(--warp-streak-duration, 400ms) ease-in both;
}
```

with `--warp-streak-duration` written onto each element from JavaScript. Every
streak ran at exactly 400 ms.

**A custom property's value is substituted where the property is declared, not
where it is used.** `--animate-warp-streak` is declared on `:root`, so its
`var()` is resolved there, where `--warp-streak-duration` does not exist — and
the fallback is baked into the value that then inherits down. Setting the
property on the element afterwards changes nothing, because the substitution
already happened.

The fix is to keep the varying part out of the theme entry. Declare everything
except the duration with `@utility`, and write the duration onto the element as
a longhand, where an inline style beats the class's shorthand:

```css
@utility animate-warp-streak {
  animation-name: warp-streak;
  animation-timing-function: cubic-bezier(0.45, 0, 0.9, 0.35);
  animation-fill-mode: both;
}
```

```ts
element.style.setProperty('animation-duration', `${streak.durationMilliseconds}ms`);
```

A `var()` in an `@theme` entry is correct when the referenced property is
global. _2026-11-05_: PR #278 hit the trap again on pragma's opening screen,
whose per-key delays all collapsed to 0, and fixed it with `@theme inline`,
which writes the `var()` into the utility so it resolves on the element. A
property that no `@theme` or `:root` rule declares can only be meant per
element, so `scripts/check-stylesheet-contents.sh` now refuses a `var()` of
one inside a static `@theme`
([dantotsu](../dantotsus/a-per-key-delay-that-every-key-read-from-root.md)).

A related pattern that *is* worth copying: when a CSS duration and a JavaScript
timer have to agree, publish the number once from the module that owns it and
let the stylesheet read it back, rather than writing it in both places.

```ts
document.documentElement.style.setProperty('--transition-hold', `${holdMilliseconds}ms`);
```

```html
<div class="transition-opacity duration-[var(--transition-hold)] [.jumping_&]:opacity-0">
```

That `var()` is on the element, not in `@theme`, so it resolves normally.

### 2. A variant bracket opening on a bare word is an attribute selector

`[body.jumping_&]:opacity-0` generates nothing. Tailwind reads a bracket opening
on a bare word as the *attribute* variant form, `body.jumping &` is not a valid
attribute name, and the utility is discarded without a word.

`[.jumping_&]:opacity-0` works. The leading dot is the whole difference.

This one **is** mechanically checkable, and now is:
`scripts/check-tailwind-arbitrary-variants.sh` runs on every commit. The full
write-up, including why `pointer-events` under the same broken variant appeared
to work and sent the diagnosis to the wrong layer, is in
[`../dantotsus/a-tailwind-variant-that-compiled-to-nothing.md`](../dantotsus/a-tailwind-variant-that-compiled-to-nothing.md).

### The habit both of these argue for

Grep the built stylesheet for the rule you think you wrote, before believing any
measurement of its effect. Both failures are invisible from the markup, from the
build output and from the browser's computed styles; both are obvious the moment
you look for the selector and it is not there.

```bash
curl -s "$PREVIEW/assets/<chunk>.css" | grep -o "jumping[^{,]*" | sort -u
```

### See also

- [`../dantotsus/a-tailwind-variant-that-compiled-to-nothing.md`](../dantotsus/a-tailwind-variant-that-compiled-to-nothing.md)
- [`judging-an-animation-you-cannot-watch.md`](./judging-an-animation-you-cannot-watch.md)
  — the measurement artefacts that made the second failure hard to read.

## `--color-*: initial` removes `white` and `black` too

`apps/talos/site/src/styles/tokens.css` opens its `@theme` with `--color-*: initial`, which drops the whole default palette. A class such as `border-white/25` then generates no rule, the border falls back to the current text colour, and nothing warns. PR #194 shipped a black outline on the tab bar this way until a screenshot showed it. In talos, write colours from the theme only (`border-on-shell/10`, `bg-shell/60`). The other applications keep the default palette.

## `light-dark()` ships unlowered, and Safari before 17.5 drops the colour

Tailwind's optimizer targets Safari 16.4 but passes
`exclude: Features.LightDark` (`@tailwindcss/node` `optimize()`), so every
`light-dark()` in `tokens.css` reaches the bundle. Safari before 17.5 drops
each declaration, and pragma rendered black on an iPhone 11 on iOS 16.6.1
([`../dantotsus/a-black-screen-on-safari-16-from-a-colour-function.md`](../dantotsus/a-black-screen-on-safari-16-from-a-colour-function.md)).

Every app that writes `light-dark()` sets `target`, `cssTarget` and
`cssMinify: 'lightningcss'` in its `vite.config.ts` from
`@borso/shared/build/browser-floor`. Find them with
`grep -l browser-floor apps/*/vite.config.ts`.

Two consequences follow.

- Lowering runs in `vite build` only. The dev server still serves
  `light-dark()`, so check lowered CSS on `vite build` then `vite preview`.
- A lowered token resolves where it is declared, on `:root`. A subtree that
  sets its own `color-scheme`, such as pragma's `.scheme-dark` Scene Mode, no
  longer switches the tokens it inherits. Give that subtree fixed tokens, as
  pragma's `--color-stage-*` are. A `color-scheme` override on `:root`
  itself, as talos's `[data-theme]`, still switches.

## A canvas reads a `light-dark()` token as text

`getComputedStyle(element).getPropertyValue('--color-x')` returns the
token's declared text, such as `light-dark(#1b1b1b, #f2f2f2)`, not a colour.
A canvas given that string as `fillStyle` ignores it and keeps black. On PR
#465 talos's graph drew every node and label halo black until its colours
were read from a hidden probe element styled with the token, through
`getComputedStyle(probe).color` (`apps/talos/site/src/lib/around-canvas.hook.ts`).

## A theme switched by an attribute needs a second variable for shadows

Seen on PR #552, which switches four looks with `[data-look]`. A `--shadow-*`
token written with its value in `@theme` did not change under the attribute. It
did once the token read a second variable, which each look sets.

A `--text-*` size and a `--color-*` of the same name both answer to one `text-`
class. Give them different names.
