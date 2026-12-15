---
summary: 'A react-aria-components `DateSegment` in a flex row collapses the space of a literal segment such as ", ", so an English date reads "12/15/2026,06:00" until each segment gets `white-space: pre`.'
triggers:
  commands:
    - '\bDateSegment\b'
  output:
    - '\d{4},\d{2}:\d{2}'
---

# A date segment drops the space of its literal

On PR #505, the `datepicker` agent drew the last-loop-lepin date fields with
`react-aria-components` 1.23.0 `DateInput`. In English the field read
`12/15/2026,06:00` (measured, `agent-browser snapshot` on `/admin` Setup).

The literal between the date and the time is its own segment, a `span` that
holds `", "`. Each segment is a flex item. A flex item's text is laid out on
its own, so its trailing space is collapsed like any line-end space (inferred, because `whitespace-pre` alone fixed it).

The fix is `white-space: pre` on every segment, the Tailwind class
`whitespace-pre`. It is in `DATE_SEGMENT_CLASS` in
`apps/last-loop-lepin/site/src/components/molecules/date-picker-styles.ts`.

The same agent saw that the bare tag `en` gives month-first dates. PR #505
maps `en` to `en-GB` for the pickers (`selectPickerLocale`).
