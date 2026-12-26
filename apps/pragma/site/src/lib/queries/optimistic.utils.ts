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
