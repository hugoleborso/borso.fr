// @FollowsBlueprint core-parser-named-error
export class IllegalStateError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'IllegalStateError';
  }
}
