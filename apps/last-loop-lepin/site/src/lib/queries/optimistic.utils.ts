interface Slugged {
  readonly slug: string;
}

// @FollowsBlueprint utils-pure-module
export function replaceEntityBySlug<TEntity extends Slugged>(
  entities: readonly TEntity[],
  slug: string,
  rewrite: (entity: TEntity) => TEntity,
): TEntity[] {
  return entities.map((entity) => (entity.slug === slug ? rewrite(entity) : entity));
}

// @FollowsBlueprint utils-pure-module
export function rewriteEntityWithSlug<TEntity extends Slugged>(
  entity: TEntity | null,
  slug: string,
  rewrite: (entity: TEntity) => TEntity,
): TEntity | null {
  if (entity?.slug !== slug) return entity;
  return rewrite(entity);
}
