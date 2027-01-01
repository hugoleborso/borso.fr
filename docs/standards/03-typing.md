# 03. Typing

## Rule

You may write `as const`, and you may write a single `as unknown`. Every other
type assertion is banned, and `any` is banned outright.

## Reason

Writing `as Foo` tells the compiler to stop checking, and it is a promise you
have no way to keep. When the shape later drifts, because of a schema change, a
renamed column, or a new API version, the assertion still compiles, and the
failure moves to runtime, usually in production and usually far from the line
that caused it.

Every case where an assertion feels necessary has an alternative that keeps the
check.

## Parsing untrusted input, so use Zod

```ts
// Don't
const body = (await request.json()) as CreateRunnerBody;

// Do
const body = createRunnerSchema.parse(await request.json());
```

The Zod schema is also where the type comes from:

```ts
export const createRunnerSchema = z.object({
  firstName: z.string().min(1),
  bibNumber: z.number().int().positive(),
});
export type CreateRunnerBody = z.infer<typeof createRunnerSchema>;
```

One definition is validated at the boundary and typed everywhere inside it.

## Narrowing a union, so use a type guard

```ts
// Don't
const finished = entry as FinishedEntry;

// Do
function isFinishedEntry(entry: LeaderboardEntry): entry is FinishedEntry {
  return entry.kind === 'finished';
}
```

A guard is a function with a body, so you can test it, and it is pure, so it
belongs in a `.core.ts` file.

## Reading JSON of a known shape, so use `as unknown` and then parse

```ts
const parsed: unknown = JSON.parse(rawPayload);
const openings = openingsSchema.parse(parsed);
```

`as unknown` is the one allowed escape, because it removes information rather
than inventing it. Chaining it as `as unknown as Foo` puts the invention back,
so the chained form is banned.

## Prefer inference to annotation

Annotate the boundary and infer the inside, because annotating every local is
noise, and it hides the moment inference produces something you did not expect.

```ts
export function buildLapTable(punches: readonly Punch[]): LapTable {
  const punchesByRunner = groupPunchesByRunner(punches);
  …
}
```

An exported function always annotates its return type, so that a change inside
the body cannot widen the public contract without anyone noticing.

## Never hand-write a type another tool derives

| Source of truth  | How to get the type                     |
| ---------------- | --------------------------------------- |
| A Drizzle table  | `typeof runnersTable.$inferSelect`      |
| A Drizzle insert | `typeof runnersTable.$inferInsert`      |
| A Zod schema     | `z.infer<typeof schema>`                |
| The Hono routes  | `createApiClient<AppRouter>` on the site |

A hand-written copy of any of the four drifts away from its source. See
[06. Data fetching](./06-data-fetching.md).

## Use `readonly` for parameters the function does not own

A pure function never mutates its arguments, so the annotation costs nothing
and it documents the contract.

```ts
export function rankRunners(runners: readonly Runner[], now: Date): Ranking {
```

## Enforced by

- `oxlint:typescript/no-explicit-any` rejects `any` outright.
- `oxlint:borso/no-type-assertion-except-unknown` allows `as const` and a single
  `as unknown` and rejects everything else.
- `oxlint:typescript/no-unsafe-argument`,
  `oxlint:typescript/no-unsafe-assignment`,
  `oxlint:typescript/no-unsafe-call`,
  `oxlint:typescript/no-unsafe-member-access` and
  `oxlint:typescript/no-unsafe-return` fail on a value that has lost its
  type. They are off inside test files, where a fixture is allowed to be a
  literal.
- `types:Button.tsx` makes `icon` a required prop of pragma's `Button` and
  `ButtonLink`, `mark` a `JSX.Element` of `ButtonAnchor`, and `label` a
  required prop of `IconButton`, so a button with no icon or an icon with no
  name does not compile; `button.types.test.ts` pins each with
  `@ts-expect-error`.
- `oxlint:no-restricted-imports` refuses `buttonVariants` imported anywhere in
  pragma's site outside `components/atoms/`, because a link given that class
  by hand is drawn as a pill the type check above never sees, which is how
  **Connect yours** on `/sessions` shipped with no icon.
- `gate:typecheck` runs `tsc --noEmit` in every workspace, and again over the
  tooling that belongs to none. Run it as `pnpm run typecheck`, never `tsc` by
  hand: `scripts/typecheck-workspace.sh` keeps what an edit did not touch, and
  a push and CI check in full. `scripts/`, `.claude/skills/` and
  `lint-rules/` are not workspaces, so `pnpm -r typecheck` never reached them
  and the root `tsconfig.json` is what does: every generator and every gate this
  repository runs on itself is checked by the same compiler as the applications.
  `tsx` strips types without reading them, so before this a name that no longer
  existed ran until the branch that reached it, and a return-type annotation
  naming a type nobody imported was invisible.
- `reviewer` checks that a derived type is derived, so a row type comes from
  `$inferSelect`, a request body from `z.infer`, and a response from the Hono
  client, rather than being written out by hand beside the thing it mirrors.
- `reviewer` checks that untrusted input is parsed with Zod rather than
  annotated into shape.
