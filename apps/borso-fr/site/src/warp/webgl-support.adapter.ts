// @FollowsBlueprint adapter-external-service
export function isWebglOffered(): boolean {
  return document.createElement('canvas').getContext('webgl') !== null;
}
