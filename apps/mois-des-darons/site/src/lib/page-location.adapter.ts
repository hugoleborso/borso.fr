/** @DependsOnExternal browser-location */

type PageLocation = Pick<Location, 'assign'>;

// @FollowsBlueprint injected-browser-api
export function leavePageFor(address: string, location: PageLocation = window.location): void {
  location.assign(address);
}
