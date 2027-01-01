// @FollowsBlueprint domain-types-module
export interface TaggedFailure {
  readonly name: string;
  readonly tags: Readonly<Record<string, string>>;
}
