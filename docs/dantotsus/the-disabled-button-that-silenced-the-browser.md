---
date: 2026-12-31
introduced-at: implementation
detected-at: production
severity: medium
related-pr: none (commit 3fd1e8aac of 2026-05-25)
fix-commits: [self]
eradication-kind: check
eradication-paths: [packages/shared/form/form.hook.ts, scripts/screens/typed-value-scan.ts, lint-rules/submit-names-what-it-refuses.js]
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

    - because the button is a copy of the one of `Login.tsx`, the same
      `disabled={!canSubmit || isSubmitting}` to the character (acc12fc3b, 40
      minutes before 3fd1e8aac), itself the button of the
      [guide of TanStack Form](https://github.com/TanStack/form/blob/%40tanstack/react-form%401.32.0/docs/framework/react/guides/basic-concepts.md).
      Before the copy the button was never disabled, and the browser named an
      empty field.

      - because its author believed that a disabled button only blocks the
        sending, and that the browser still names the field. This belief is a
        hypothesis. 3fd1e8aac adds `maxLength`, which only the browser reads, to
        Nom and Notes with the disabled button, and keeps `required` on Nom.
        Neither commit carries a link to its conversation.

**Trigger.** Type 33 characters or more in Téléphone, or « 300 p » in Capacité.
The 36 characters grey the button since 9514a2ffb lowered the limit of the form
from 256 to 32.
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
  reviewer to read each one. The lint, then the walk, found more after it.
- **`pnpm screens`:** it typed nothing, so `canSubmit` stayed true.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Test the figure of each Zod limit | ours | Green on the defect |
| `maxLength` required on every field by the compiler | ours | Téléphone stops at 32 and drops the end in silence. « 300 p » still greys the button |
| Drop `disabled` alone | ours, Chromium | « 300 p » is named, the 36 characters and the blank name are not |
| A line under the button saying what is missing | `FormGapsNote` of Last Loop | Works where it exists. Each author has to think of it |
| `canSubmitWhenInvalid` and `onSubmitInvalid` of TanStack Form, with the browser's `setCustomValidity` | [Focus management, TanStack Form](https://github.com/TanStack/form/blob/%40tanstack/react-form%401.32.0/docs/framework/react/guides/focus-management.md), which focuses the first refused field | The 4 values above are named, 0 request leaves |
| Type in every field of every screen in `pnpm screens`, and look at the buttons | ours | 17 more buttons on 8 applications, whatever file computes the condition |

## Countermeasure

« Enregistrer » stays pressable on the sheet of a bar. Pressing it opens the tab
of the refused field, focuses it and shows « 32 caractères au plus ». Capacité
now refuses above 100 000 as the API does.

## Eradication

A value typed in a field no longer silences a button, in any application. Three
places hold it, each for what the one before cannot see.

- **The form.** `useForm` of `@borso/shared/form/form` keeps `canSubmit` true and
  gives the browser the reason from the validator. It finds the field through
  `form.Field`, or through the control the person typed in when the form calls
  `form.setFieldValue`. The pressed button says it when the field is not on the
  screen. A `required` field holding one space is refused, which the browser
  alone accepts.
- **The lint, while the author writes.** It refuses the library's `useForm`, a
  submit button disabled by anything but a send in flight, and any button
  disabled by a value typed in the same file, whatever its `type` and handler.
- **The walk, on every pull request, for the applications it changes.**
  `pnpm screens` types nothing, a space, a letter, two digits, a usual value and
  one as long as the field takes in every field it opens. Where no `maxLength`
  stops it, that last one holds 70,000 characters, above the longest limit of a
  field, the 64,000 of the chords of Pragma. A number, a date and a time get
  their two extremes. A limit above 70,000 on a field with no `maxLength` would need
  that number raised. It refuses a button one of them greys with no line saying
  why, and a submit that sends nothing and says nothing on one space.

A button may stay grey when its `aria-describedby` points at a line that says
why. The walk reads that line.

The lint does not follow a condition computed in another file, nor one named like
a send, such as `isPending`. The walk sees both. A tester proved the first walk
too short: with the limit of 32 in a hook of another file, « Enregistrer » of the
account went grey and every gate passed, because the walk typed 10 digits in a
phone and 40 characters in a text.

What nothing sees:

- A screen or a sheet `apps/<app>/test/screens/screen-walk.ts` does not open, and
  a field that appears only after something was typed.
- A choice that is not typed, such as a list, a box or a slider.
- A button that none of the typed values frees, such as one waiting for a code of
  an exact format. The walk cannot tell it from a button closed for another reason.
- A `type="button"` whose handler returns in silence, unless it goes through the
  shared form. The walk never presses one, because it may delete.
- A submit that stays pressable and is silent on a too long value, outside the
  shared form. The walk presses with one space only.

**Reference:** the commit adding this file.

```diff
-  const canJoin = isCompleteJoinCode(normalized);
+  const joinForm = useForm({
+    defaultValues: { code: '' },
+    validators: { onSubmit: joinFormSchema },
-            disabled={!canJoin}
             onClick={() => {
-              void navigate(`/partie/${normalized}`);
+              void joinForm.handleSubmit();
```

`for app in $(ls -d apps/*/test/screens | cut -d/ -f2); do pnpm screens "$app" --typed; done`
printed 17 buttons before the repair and none after it, on 1053 screens and sheets.
One of them is « Proposer » of Mois des darons, whose condition sits in another
file.
The longer values found no other silent button, on 1100 screens and sheets of 9
applications.

| Way | Run | Result |
| --- | --- | --- |
| `disabled={!canSubmit}` written again in `TaskForm.tsx` of Pragma | `lint-rules/submit-names-what-it-refuses.test.js` | refused |
| the library's `useForm` imported in a new file of Skull King | `lint-rules/submit-names-what-it-refuses.test.js` | refused |
| names the refused field when the submit button copied from the guide is pressed | `packages/shared/form/form.hook.test.tsx` | refused |
| `isDisabled={isPhoneTooLong(phone)} onActivate={…}` on the `Button` of Borsouvertures, which has no `type` | `lint-rules/submit-names-what-it-refuses.test.js` | refused |
| `<Button type="button" disabled={isTooLong} onClick={…}>` under the shared `useForm` | `lint-rules/submit-names-what-it-refuses.test.js` | refused |
| `disabled={!canJoin}` on a join code held by `useState`, with no form | `lint-rules/submit-names-what-it-refuses.test.js` | refused |
| names the field typed without a form.Field when it holds | `packages/shared/form/form.hook.test.tsx` | refused |
| sends a value the code wrote in the same tap, before the screen shows it | `packages/shared/form/form.hook.test.tsx` | refused |
| names the button a typed value greys, whatever draws it | `scripts/screens/typed-value-scan.browser.test.ts` | refused |
| names the button a too long value greys in a field of type | `scripts/screens/typed-value-scan.browser.test.ts` | refused |
| `disabled={!canSave}` from a hook of another file holding `z.string().max(32)`, in `ContactDetailsForm.tsx` of Pragma | `pnpm screens pragma --typed` | refused |
| `isDisabled={!canImport}` from a hook of another file holding `z.string().max(64)`, in `GameImportForm.tsx` of Borsouvertures | `pnpm screens borsouvertures --typed` | refused |
| a `disabled` computed from a value but named `isPending` | `lint-rules/submit-names-what-it-refuses.test.js` | passes |
