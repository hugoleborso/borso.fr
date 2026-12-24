# 05. Front end architecture

## Rule

A component lives in exactly one of three folders, chosen by what the component
imports. A route composes organisms and owns nothing else.

```
site/src/
  components/
    atoms/        no component children, and no domain knowledge
    molecules/    a few atoms, and one responsibility
    organisms/    a screen region that owns user interface state
  routes/         one folder per route, composing organisms
  lib/            queries and pure helpers
  i18n/           translation catalogues
  styles/         one design token file, and nothing else
```

## Reason

The folder tree is the design review, because a reviewer can ask "what
primitives does this application have" and answer it by listing `atoms/`,
without opening a file.

The dependency direction is the second reason. An atom cannot import a
molecule, and a molecule cannot import an organism, so a circular import
between components is impossible and the leaf components stay reusable.

## Product invariants

Two rules hold on every screen of every application, on a phone and on a
desktop. The operator set them on 2026-12-22 and does not want to say them
again. They win over a spec, a mockup or an application's `DESIGN.md` that says
otherwise.

1. **No unnecessary text, and never a long one.** A text stays only when the
   screen loses information or an action without it. No interface text passes 80
   characters, about two lines on a phone. Legal texts, the rules of a game
   opened in a viewer and messages no screen draws are the exceptions, listed with their reason in `LONG_BY_DESIGN` of
   `scripts/pr/copy-length.core.ts`.
2. **No scroll, except through one list of the same elements.** The page, a
   sheet, a dialog and a form all fit, down and sideways, at 375 by 667 pixels
   and at 1280 by 720. Songs, runners or games in a list may scroll. Two
   sections, a form, a chart or a paragraph may not.

   One other thing may scroll: a long text the reader opens on purpose, in a
   viewer dedicated to that text (operator, 2026-12-23). The viewer holds the
   text, the controls that act on it and the way out, nothing else. A long text
   among other content shows its first lines and opens the viewer on a tap.

   Only a component marked `data-scrolls` scrolls
   ([ADR-2026-12-24T0108](../adr/2026-12-24T0108-scrolling-is-a-marked-component-property.md)).
   An atom or a molecule carries the mark, and an organism or a route composes
   `ScrollList`, `TextViewer` or `Sheet`. The kinds are `list`, `text`, `field`
   for a text field, and `short-phone` for a frame that scrolls only under 667
   pixels high. `packages/shared/interface/marked-scrolling.css` gives the
   scroll. On a screen whose bars stay pinned the page may carry the one list,
   marked `data-scrolls-with-page`, and everything but that list still fits.
   Copy `atom-scroll-list`, `molecule-text-viewer`, `atom-marked-sheet`,
   `design-system-file` and `test-screen-walk`.

One screen is exempt from the second rule: the concert ticket of pragma's public
landing, which scrolls under its large poster. The operator designed it that way
and refused the version that fits (2026-12-23). Do not shrink the poster.

Both rules serve the same reader, who opens the application to do one thing and
should see it without reading or searching.

When content does not fit, delete text first, then tighten spacing, then split
into tabs or steps. Never shrink a tap target or hide the overflow, because
clipped content is lost where scrolled content was only far. Dropping data or an
action to make room is the operator's decision.

Screens and texts older than the rule may still break it. The change that
touches one brings it in line.

## The atom

An atom is a user interface primitive with no component children of its own,
and it knows nothing about the domain, so its props are presentational.
Examples are `Button`, `Input`, `Label`, `Badge`, `Chip`, `Icon`, `Spinner`,
`Avatar`, and `Card`.

A component named after a domain noun is not an atom, so `RunnerBadge` is a
molecule and `Badge` is the atom it uses.

## The molecule

A molecule is a small composition of atoms with a single responsibility, e.g.,
`SearchBar` is an `Input` and an `Icon`, and `MemberChip` is an `Avatar` and a
`Label`.

A molecule may know a domain type, and it does not fetch and it does not
decide, because it renders what it is given.

## The organism

An organism is a screen region that composes molecules and atoms, owns user
interface state, and drives a user flow. Examples are `CatalogGrid`,
`SetlistEditor`, `MasteryMatrix`, `Leaderboard`, and `CourseMap`.

An organism may call `useQuery` and `useMutation`, and it is the lowest level
that is allowed to.

## The route

A route file lives under `routes/`, and it owns routing concerns such as
parameters, navigation, and redirects, and it composes organisms. It holds no
layout primitives and no business logic.

## Choosing a folder

Ask what the component imports. A component that imports no other component is
an atom. A component that imports only atoms is a molecule. A component that
imports a molecule, calls a query hook, or holds flow state is an organism.

A component that imports a sibling from its own folder is usually wrong,
because the sibling normally belongs one folder down.

Read the answer in both directions. A file sitting in `molecules/` or
`organisms/` that imports no component is not the thing its folder says it is:
either it renders one element and owns no composition, in which case it is an
atom and moves down, or it renders raw markup where an atom belongs, in which
case the primitive it inlined moves out to `atoms/` and it composes it. Both
cases read the same from the folder tree, as a populated bucket whose atoms do
not exist, which is exactly what the review the tree is supposed to support
cannot see.

## Layouts we do not use

We do not use a flat `components/` folder, a `ui/` folder that holds
everything, a `shared/` or `common/` folder used as a dumping ground, or a
folder per component with an `index.tsx` that only re-exports. Import the file
directly.

## One component per file

The file is named after the component in `PascalCase`, and any pure helper the
component needs moves to a sibling `.utils.ts` or `.core.ts` file, as described
in [02. Purity and core files](./02-purity-and-core-files.md).

```
organisms/Leaderboard.tsx
organisms/leaderboard-rows.core.ts
organisms/leaderboard-rows.core.test.ts
```

## Props

Props are a flat object of primitives, domain types, and callbacks.

Spreading the rest of the props onto a DOM node is allowed in an atom, where it
is the point, and it is not allowed anywhere else. A callback is named
`on<Event>` and receives the domain value rather than the DOM event, e.g.,
`onRunnerSelected(runnerId: string)`. A set of boolean props that together mean
"which variant" is banned, and you write `variant: 'primary' | 'ghost' |
'danger'` instead.

A variant table goes through `cva`, so the variants are one typed object that a
reviewer can read at a glance.

## Every screen works at 375 pixels

Every screen renders correctly at 375 pixels wide, so Tailwind's `sm:`, `md:`,
and `lg:` prefixes are mandatory on any class that affects layout, which
includes `grid-cols-`, `flex-row`, `gap-`, `p-`, `w-`, `max-w-`, fixed width
sidebars, and full screen modals.

Write the mobile layout first, and then opt into the desktop layout with `lg:`.

A screen shows one section at a time when its sections do not all fit without
scrolling. Split them with tabs or a segmented control inside the screen.

Wherever an opening, a song, a route or any other item with a picture of its
own is named, the name sits beside a small preview of it. A text-only row
makes the reader recall what the picture would have shown.

## The interface does not explain itself

A screen carries data and controls, not sentences about the screen. A page
subtitle that says what the page is for, a hint under a field that says how to
use it, and a button whose label repeats what its icon already says are all
text a member reads once and then scrolls past every day. When a control needs
a sentence to be understood, change the control.

- A create action is a round `+` button (an icon-only button, or the icon
  button variant on a link: `iconButtonVariants` in pragma), named through
  `aria-label` and `title`, so it costs no width and still reads to a screen
  reader.
- A new button, link drawn as a button or menu entry carries its icon, and a
  brand or a device carries its own logo (Google, Apple, Instagram). The
  operator asked for it on PR #510, after a text-only Google button shipped.
- A page header is the title, plus a subtitle only when it carries data: a
  date, a venue, a count no other control on the screen already shows.
- A placeholder names the thing (`New task`), not the procedure (`New task,
  just the title`).

Text stays where the screen cannot show the information any other way: a
template's placeholder syntax, the file formats an upload accepts, a gesture
with no visible affordance, a licence attribution, an error.

```tsx
// Don't
<Button variant="accent"><Icon name="plus" size={14} />{t('catalog.newSong')}</Button>

// Do
<Button variant="accent" size="icon" aria-label={t('catalog.newSong')} title={t('catalog.newSong')}>
  <Icon name="plus" size={22} />
</Button>
```

## Interactive primitives come from React Aria

pragma's interactive primitives wrap React Aria Components
([ADR-2026-11-03T1438](../adr/2026-11-03T1438-pragma-interactive-primitives-come-from-react-aria-components.md)).
The library owns the behaviour: dismissal, focus, keyboard and press handling.
pragma's Tailwind classes own the look, set on each part through `className`,
so a migrated primitive draws the same pixels as the one it replaced.

| Primitive | React Aria parts |
| --- | --- |
| `Menu` | `MenuTrigger`, `Popover`, `Menu`, `MenuItem` |
| `Sheet`, `ConfirmDialog` | `ModalOverlay`, `Modal`, `Dialog` (`alertdialog` for a confirmation) |
| `SectionTabs` | `Tabs`, `TabList`, `Tab`, with manual activation |
| `Chip` and `RoundAction` when they toggle | `ToggleButton` |
| `FilterPillGroup`, `InstrumentIconPicker` | `ToggleButtonGroup` |
| `CheckableRow` | `CheckboxField`, `CheckboxButton` |
| `SegmentedChoice` | `RadioGroup`, `RadioField`, `RadioButton` |
| `ScoreInput` | `NumberField` |
| `BarPlaceSearch`, `SuggestSongField` | `Autocomplete`, `SearchField`, `ListBox` |
| `FileDropZone` | `DropZone`, `FileTrigger` |

These stay hand-written, because the library would change what the band sees
or how a gesture behaves:

- `EnumSelectField` keeps the native `<select>` and the phone's own picker.
- `EnergyMeter` keeps its relative slide of 32 px per level. React Aria's
  `Slider` maps the pointer to an absolute spot on the track and writes on
  `pointerdown`, the defect of
  [the energy bar dantotsu](../dantotsus/a-control-that-wrote-before-the-gesture-was-decided.md).
- `PickableSongRow` keeps focus in the song search. React Aria's checkbox
  focuses its own input on every press, which closes the phone keyboard.
- `TaskRow` keeps the platform's native checkbox, which React Aria hides.
- `TransposeStepper` keeps a plain readout between its two buttons.
  `NumberField` makes the value an input that takes focus on a tap.
- `Input` and `LabelledField` stay native. `TextField` changes the value and
  change callback every caller passes, for the same pixels.
- `UndoSnackbar` waits for React Aria's toast to leave `UNSTABLE_`.

A React Aria `Button` drops `title`. A primitive that needs the tooltip passes
`render` and returns its own `<button>`, which is why `Menu` and `Chip` stay on
the raw-button list. Style a pressed, selected or focused state with React
Aria's `data-pressed`, `data-selected` or `data-focus-visible`, not `:active`
or `:focus-visible`: a press focuses a hidden input programmatically, and the
browser then shows a keyboard ring after a tap.

## Enforced by

- `oxlint:borso/atomic-design-import-direction` fails when an atom imports from
  `molecules/` or `organisms/`, or a molecule imports from `organisms/`.
- `oxlint:borso/atomic-design-composition` fails when a file in `molecules/` or
  `organisms/` renders markup and imports no component at all. The direction
  rule keeps the dependency arrow pointing one way, and this one asks that the
  arrow exist.
- `oxlint:borso/no-flat-components-folder` fails on a component placed directly
  under `components/`.
- `oxlint:borso/no-components-outside-buckets` fails on a component under
  `routes/` that is not the route's own page. Every atomic design rule reads the
  bucket out of the path, so a component living in `routes/` was invisible to
  all of them, and that is where components accumulate.
- `oxlint:borso/no-query-hooks-outside-organisms` rejects `useQuery` and
  `useMutation` in `atoms/` and `molecules/`.
- `oxlint:borso/no-raw-interactive-element (pragma/site)` rejects a `<button>`
  outside `Button`, `IconButton`, `RoundAction`, `Chip`, `ListRow` and `Menu`,
  any `<dialog>`, and an import of React Aria's `Dialog`, `Modal`,
  `ModalOverlay`, `Popover` or `Sheet` parts outside `Sheet` and `Menu`. A raw
  element draws a control the design system does not know: no icon, no tap
  target, no variant, and a dialog with its own close button, scroll area and
  focus. The two full-screen scene views keep a native `<dialog>` on a
  line-level exception.
- `script:scripts/check-pwa-assets.sh` fails a manifest naming an icon that does
  not ship, which otherwise installs a grey square while every other gate passes.
- `reviewer` checks that a route composes organisms and owns no layout
  primitive, because the atomic rules read the bucket out of the path and a
  route is in no bucket.
- `reviewer` checks that no new page subtitle, field hint or button label
  explains the interface: a create action is a short label beside its icon,
  and a sentence survives only for what the screen cannot show.
- `reviewer` checks that every screen holds together at 375 pixels, using
  `agent-browser` for anything measurable and `scripts/phone.sh` for anything
  touched, because a synthetic click is not a tap.
- `script:scripts/pr/check-copy-length.ts` fails while any catalogue holds an
  interface text longer than 80 characters.
- `script:scripts/quality/walk-screens.ts` opens every screen and sheet
  `apps/<app>/test/screen-walk.ts` names, at both sizes, with the seeded data
  and again with long texts, and fails when anything unmarked scrolls or a
  declared route is not named. It starts the whole application, so it runs by
  hand and never in CI.
- `oxlint:borso/scroll-marks-in-shared-pieces` rejects `data-scrolls` outside an
  atom or a molecule, a kind the style sheet does not know, and a line-level
  exception to the scroll rules. `unconvertedApps` in `.oxlintrc.json` names the
  applications that still follow the rule before the mark.
- `script:scripts/hooks/checks/screen-fits.core.ts` measures the page after
  every `agent-browser screenshot` and tells the agent when it scrolls for
  anything but one list.
- `reviewer` checks both product invariants on every screen a change touches. The
  visual validator gives each one a row, because no gate can judge that a text
  is unnecessary.
- `reviewer` checks that a named item with a preview of its own shows it.
- `reviewer` checks that a prop set has not grown a family of booleans where one
  variant string belongs.
- `reviewer` checks that a control taking a drag or a slide writes nothing on
  `pointerdown`. A vertical swipe the page is entitled to still arrives at the
  control as a `pointerdown` and a `pointermove` or two before the browser rules
  it a scroll and sends `pointercancel`, so a control that commits on the way
  down rewrites whatever the thumb was resting on while the user was only
  scrolling past it. `touch-action` decides who gets the gesture; it does not
  stop those events reaching the handler. The write belongs on `pointerup` for a
  tap, and on the first `pointermove` that has travelled further along the
  control's own axis than across it for a slide.
