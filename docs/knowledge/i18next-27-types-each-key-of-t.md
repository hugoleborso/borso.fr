---
summary: 'i18next 27 types `t()` per key, so a translator typed as `(key: TranslationKey, ...) => string` no longer accepts it; borso-fr fails typecheck and the bump needs a migration, not a version change (measured 2026-12-10, PR #485).'
triggers:
  output:
    - "is not assignable to parameter of type 'TitleTranslator'"
---

# i18next 27 types each key of `t()`

Measured on 2026-12-10, on Dependabot's PR #485 (i18next `^26.3.4` to `^27.2.9`). The bump installed and every other app typechecked. `apps/borso-fr` failed on two lines:

- `site/src/art/mondrian/App.tsx(68,49): error TS2345: Argument of type 'TFunction<"translation", undefined>' is not assignable to parameter of type 'TitleTranslator'.`
- `site/src/art/mondrian/titles.utils.test.ts(15,71)`: a `[TranslationKey, Readonly<Record<string, string>> | undefined]` tuple is not assignable to the per-key parameter list of `t`.

`TitleTranslator` in `site/src/art/mondrian/titles.utils.ts` is `(key: TranslationKey, interpolations?: Readonly<Record<string, string>>) => string`. In 27, `TFunction` is overloaded per key, so it is no longer assignable to a function that takes the whole key union. Making the options a mutable `Record`, or spreading them, did not fix it (both tried in that session).

## What it means for the next bump

- It is a migration of every place that passes `t` as a typed function, starting with `TitleTranslator`. `grep -rln "TranslationKey" apps/*/site/src` lists the files that type keys by hand.
- The session closed #485 with that reason. What Dependabot does after a closed major-version pull request was not checked.
- Run `pnpm typecheck` at the root after the bump. Since PR #487's sweep it checks every workspace (`docs/dantotsus/the-root-typecheck-that-checked-no-app.md`).
