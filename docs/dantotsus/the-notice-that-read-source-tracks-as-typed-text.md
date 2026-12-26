---
date: 2026-12-26
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#597'
fix-commits: [self]
eradication-level: 2
eradication-paths: [apps/pragma/site/src/lib/typed-texts.core.ts, apps/pragma/site/src/lib/kept-routes.test.ts]
time-to-detect: hours
tags: [pragma, offline, testing, review]
zone: apps/pragma/site/src/lib/typed-texts.core.ts
recurs: none (no earlier entry is about a list that shows what it does not exclude)
---

# The notice that read source tracks as typed text

## User impact

Found by a review after the merge. No member reported it, and the feature had
been in production for minutes.

| | Seen | Expected |
| --- | --- | --- |
| A member reorders the source tracks of a mashup with no network, another member deletes the song, the phone returns | A notice of up to 36 lines: each track's title and artist, and a date such as `2026-12-26T10:00:00.000Z` | The song's name, and the text the member typed, which here is none |

Measured by the reviewer's probe, which printed `["Thunderstruck","AC/DC","2026-12-26T10:00:00.000Z","Highway to Hell","AC/DC"]`
for two tracks.

## Causal chain

- The notice prints one line per value of `typedTexts`.
  - `typedTexts` held the titles, artists and Spotify dates of the source tracks.
    - Why? `listTypedTexts` walked the refused change and kept every string whose field name no list excluded.
      - Why were source tracks not excluded? PR #597 added `sourceTracks` to a song, and PR #593 wrote the list the same day. Neither branch saw the other until the merge.
        - Why did the merge not add it? The faulty line made a field shown unless named:

          ```ts
          return !UNTYPED_FIELDS.has(name) && !IDENTIFIER_NAME.test(name);
          ```

## Root cause of occurrence

*Thought a field of a band row is text a member typed unless it is listed as a
choice, an identifier or a date, actually most fields added to a row are picked,
computed or answered by a service, and the one who adds a field does not read
this list.*

The source is the list itself before the change: five reasons to hide, twenty
names, and a pattern for identifiers. The offline plan's behaviour 11 asks for
« the name noted when the change was made and the typed text ».

## Detection failure causes

- **Typing:** the function takes `unknown` and reads field names as strings, so a new field of `SongRow` changes no type here.
- **Local validation:** `kept-routes.test.ts` failed only when a free text was hidden with no reason. A new text that was shown passed. It also read the API's input schemas, which drop the Spotify date, so a field that lives on the row alone was out of its sight.
- **Review:** the two technical validations of PR #597 ran before the merge with the band without network, and the code that joined the two was read by no one before production. The sweep of PR #597 had it reviewed.

## Countermeasure

`typed-texts.core.ts` holds one declaration of the fields a member types and
shows only those, at any depth. Two tests failed on the tree before the change
and pass after it, with the 7,133 core tests of the application.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the pull request that adds this file, in its commit "show in a
refused change only what a member typed".

```diff
-const UNTYPED_FIELDS_BY_REASON = {
-  return isTypedField(name) ? listTypedTexts(value) : [];
+const TYPED_FIELDS_BY_KIND = {
+  return TYPED_FIELDS.has(name) ? listTypedTexts(value) : [];
```

A field nobody declares is hidden, so `kept-routes.test.ts` now names every
text field of a kept route that is neither declared typed nor given a reason
in `FREE_TEXTS_NEVER_SHOWN`.

**Proof it can fail:** with `album` removed from the declaration, the test
fails and names `album`.

**Similar instances:** `grep -rn "NEVER_SHOWN = \|TYPED_NUMBERS = " apps/pragma/site/src/lib`
finds the numbers, which already had both sides, `TYPED_NUMBERS` and
`NUMBERS_NEVER_SHOWN`.
