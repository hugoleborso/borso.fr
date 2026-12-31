const spots = new Set<HTMLDivElement>();
const spotListeners = new Set<() => void>();

function publishSpots(): void {
  for (const listener of spotListeners) listener();
}

export function subscribeToMessageSpots(onStoreChange: () => void): () => void {
  spotListeners.add(onStoreChange);
  return () => {
    spotListeners.delete(onStoreChange);
  };
}

export function readMessageSpot(): HTMLDivElement | null {
  return [...spots].at(-1) ?? null;
}

// @FollowsBlueprint ref-callback-browser-api
export function trackMessageSpot(spot: HTMLDivElement | null): () => void {
  if (spot === null) return () => undefined;
  spots.add(spot);
  publishSpots();
  return () => {
    spots.delete(spot);
    publishSpots();
  };
}
