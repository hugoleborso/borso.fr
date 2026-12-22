// eslint-disable-next-line no-magic-numbers -- the six faces of one die, a closed list no constant names better than its own digits
export type DieFace = 1 | 2 | 3 | 4 | 5 | 6;

// @FollowsBlueprint domain-types-module
export type DicePair = readonly [DieFace, DieFace];
