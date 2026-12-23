export interface Listeners<Event> {
  readonly add: (listener: (event: Event) => void) => () => void;
  readonly emit: (event: Event) => void;
}

// @FollowsBlueprint utils-pure-module
export function createListeners<Event>(): Listeners<Event> {
  const listeners = new Set<(event: Event) => void>();
  return {
    add: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit: (event) => {
      for (const listener of listeners) listener(event);
    },
  };
}

export function whenHeard<Event>(
  listeners: Listeners<Event>,
  isExpected: (event: Event) => boolean = () => true,
): Promise<void> {
  return new Promise((resolve) => {
    const stop = listeners.add((event) => {
      if (!isExpected(event)) return;
      stop();
      resolve();
    });
  });
}
