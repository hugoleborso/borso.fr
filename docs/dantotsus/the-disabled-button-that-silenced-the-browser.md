---
date: 2026-12-31
introduced-at: implementation
detected-at: production
severity: medium
related-pr: none (commit 3fd1e8aac of 2026-05-25)
fix-commits: [self]
eradication-kind: check
eradication-paths: [packages/shared/form/form.hook.ts, lint-rules/submit-names-what-it-refuses.js]
time-to-detect: days
tags: [frontend, forms, pragma]
zone: apps/pragma/site/src/components/organisms/BarForm.tsx
recurs: none (the first entry on a form that refuses a value in silence)
---

# Pragma: « Enregistrer » goes grey on a bar with 0 word on the screen instead of the field to correct

## User impact

A member filling in a bar cannot save it, and the screen never says which field
holds it. Measured on the local server, Chromium at 375 × 667.

| | Seen | Expected |
| --- | --- | --- |
| 36 characters in Téléphone | Grey button, 0 word, 0 request | The sheet saved, or the field named with its reason |
| « 300 p » in Capacité | The same, while the browser holds « Please match the requested format. » | The same |
| One space in Nom | The same, no message held | The same |
| 999999 in Capacité | Sent, then refused by the API | The same |

Production holds 19 bars, 3 with a phone number, the longest of 17 characters
(measured). How many members met it is unknown, because nothing leaves the
browser.

## Causal chain

- « Enregistrer » is grey and the screen names no field.
  - because `BarForm` reads `canSubmit` alone and turns it into `disabled`. The
    name of the refused field and its reason stay in `field.state.meta.errors`.
    This is the line of defect: `disabled` is true instead of false.

    ```tsx
    disabled={!canSubmit || isSubmitting}
    ```

    - because commit 3fd1e8aac copied the button from the
      [guide of TanStack Form](https://github.com/TanStack/form/blob/%40tanstack/react-form%401.32.0/docs/framework/react/guides/basic-concepts.md),
      with the same selector and the same `disabled`. In its parent the button
      was never disabled, and the browser named an empty field.

      - because its author believed that a disabled button only blocks the
        sending, and that the browser still names the field. The same commit
        keeps `required` on Nom beside the disabled button. This belief is a
        hypothesis: the commit carries no link to its conversation.

**Trigger.** Type 33 characters or more in Téléphone, or « 300 p » in Capacité.
`packages/shared/form/form.hook.test.tsx` replays it on the button of the guide.

## Root cause of occurrence

*Thought a disabled button only blocks the sending and the browser still names
the field, actually the browser names a field only when the form is submitted,
which `disabled` forbids, and it knows nothing of the limits written in Zod.*
(Material)

The [HTML standard](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html):
« A form control that is disabled must prevent any click events that are queued
on the user interaction task source from being dispatched on the element. »

With the `disabled` line alone changed, Chromium names « 300 p » and focuses
Capacité. The 36 characters stay silent, because that limit is in Zod.

## Detection failure causes

- **tsc:** `disabled` takes any boolean, so `!canSubmit` compiles.
- **Unit tests:** `bar-form.core.test.ts` reads whether the schema accepts a
  value. It never draws the button. A test of the figure 32 would write a second
  time the constant the form and the API already share.
- **Standard 06:** its rule on greyed buttons dates from 17 December and asked a
  reviewer to read each one. 28 buttons stayed grey and silent.
- **`pnpm screens`:** it types nothing, so `canSubmit` stays true.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Test the figure of each Zod limit | ours | Green on the defect |
| `maxLength` required on every field by the compiler | ours | Téléphone stops at 32 and drops the end in silence. « 300 p » still greys the button |
| Drop `disabled` alone | ours, Chromium | « 300 p » is named, the 36 characters and the blank name are not |
| A line under the button saying what is missing | `FormGapsNote` of Last Loop | Works where it exists. Each author has to think of it |
| `canSubmitWhenInvalid` and `onSubmitInvalid` of TanStack Form, with the browser's `setCustomValidity` | [Focus management, TanStack Form](https://github.com/TanStack/form/blob/%40tanstack/react-form%401.32.0/docs/framework/react/guides/focus-management.md), which focuses the first refused field | The 4 values above are named, 0 request leaves |

## Countermeasure

« Enregistrer » stays pressable on the sheet of a bar. Pressing it opens the tab
of the refused field, focuses it and shows « 32 caractères au plus ». Capacité
now refuses above 100 000 as the API does.

## Eradication

The button of the library's guide, copied word for word, names the refused
field. `useForm` of `@borso/shared/form/form` keeps `canSubmit` true and gives
the browser the reason from the validator. In a site, lint refuses the library's
`useForm`, and a submit button disabled by anything but a send in flight.

The rule knows a send by its name, such as `isSubmitting` or `isPending`, so a
value named like one passes. A button outside a form, with its own `onClick`, is
not judged.

**Reference:** the commit adding this file.

```diff
-import { useForm } from '@tanstack/react-form';
+import { useForm } from '@borso/shared/form/form';
-                disabled={isSubmitDisabled(canSubmit, isSubmitting)}
+                disabled={isSubmitting}
```

The rule run on the sites before the repair found 57 `useForm` of the library
and 32 buttons. 4 buttons of Last Loop keep `disabled`, each with where its
screen says why.

| Way | Run | Result |
| --- | --- | --- |
| `disabled={!canSubmit}` written again in `TaskForm.tsx` of Pragma | `lint-rules/submit-names-what-it-refuses.test.js` | refused |
| the library's `useForm` imported in a new file of Skull King | `lint-rules/submit-names-what-it-refuses.test.js` | refused |
| names the refused field when the submit button copied from the guide is pressed | `packages/shared/form/form.hook.test.tsx` | refused |
| a `disabled` computed from a value but named `isPending` | `lint-rules/submit-names-what-it-refuses.test.js` | passes |
