# Invariants of archipel, in `api/src/groups`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Group

- A player is a member of a group once, because the group and the player
  form the primary key.
Held by: `groups.schema.test.ts` › keys a membership on its group and player, so a player joins a group once
