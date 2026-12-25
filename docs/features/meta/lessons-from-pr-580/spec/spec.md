# Lessons from PR #580

## Goal

Remove the causes [the inventory](../inventory.md) found, with the code each one needs. No code an application ships changes.

## Behaviour

1. `playBotGameShowing` plays the seeds from the given one until a bot game shows the case its caller names, and throws after 20 games that do not. The tests of the statistics and those of the city expansion that need a case use it.
2. `listCopies`, in the fixtures of Archipel's rules, replaces the copies of the same expansion of card counts in its two game players for tests. The games they play are the same for the same seed.
3. `scripts/mutate-changed.sh` runs nothing, and adds no shard, for a change to `vitest.browser.config.ts`. A change to `vitest.config`, `vitest.mutation.config` or `vitest.timeout.config` still dry-runs its workspace.
4. `borso/no-french-identifiers` accepts « piece » in every application, and has no `allowedWords` option.
5. `scripts/phone.sh touch` and `drag` print the browser's own sentence and exit 1 on a selector it cannot parse.
6. `no-hand-drawn-art` refuses `createOscillator` or `OscillatorNode` written into a site with no `@AssetSource`, as it refuses a drawing.
7. In a hosted session, Archipel's `test:browser` links the Chromium of the image to the revision Playwright asks for before it starts. Elsewhere it starts as before.

8. The pictures `table-content.browser.test.ts` compares are taken once the fonts, the drawings and the ending animations are done, and the merchant's may differ by 5 of 255 on a channel.

## Out of scope

The synthesised sound of a chess move in Borsouvertures, which is the operator's choice.
