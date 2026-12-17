interface Identified {
  readonly id: string;
}

// @FollowsBlueprint utils-pure-module
export function replaceEntityById<TEntity extends Identified>(
  entities: readonly TEntity[],
  id: string,
  rewrite: (entity: TEntity) => TEntity,
): TEntity[] {
  return entities.map((entity) => (entity.id === id ? rewrite(entity) : entity));
}

export function replaceChangedFields<TEntity extends object>(
  entity: TEntity,
  source: TEntity,
  change: object,
): TEntity {
  const changed = Object.entries(source).filter(([field]) => field in change);
  return { ...entity, ...Object.fromEntries(changed) };
}

/**
 * @Blueprint utils-settle-temporary-entity
 * @BlueprintName Settle A Temporary Entity
 * @BlueprintUsage Use to reconcile an optimistic insert from the row the write itself returned, instead of refetching the list to learn the identifier.
 * @BlueprintDescription Swaps the row an insert wrote under a client generated identifier for the row the server answered with, which is the only thing the client did not already know. It is what lets an insert drop its `onSettled` refetch like every other write, and the swap is keyed on the temporary identifier rather than on a position, so a concurrent write landing in between moves the row without losing it.
 */
export function settleTemporaryEntity<TEntity extends Identified>(
  entities: readonly TEntity[],
  temporaryId: string,
  settled: TEntity,
): TEntity[] {
  return entities.map((entity) => (entity.id === temporaryId ? settled : entity));
}

export function reorderById<TEntity extends Identified>(
  entities: readonly TEntity[],
  orderedIds: readonly string[],
): TEntity[] {
  const byId = new Map(entities.map((entity) => [entity.id, entity]));
  const ordered = orderedIds.flatMap((id) => {
    const entity = byId.get(id);
    return entity === undefined ? [] : [entity];
  });
  const placed = new Set(ordered.map((entity) => entity.id));
  return [...ordered, ...entities.filter((entity) => !placed.has(entity.id))];
}
