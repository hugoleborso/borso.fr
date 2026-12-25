export interface DeviceNotes {
  readonly read: (name: string) => unknown[];
  readonly write: (name: string, notes: readonly unknown[]) => void;
}

export interface NoteStorage {
  readonly getItem: (name: string) => string | null;
  readonly setItem: (name: string, text: string) => boolean;
}

const NO_NOTES = '[]';

function parseNotes(text: string): unknown[] {
  try {
    const notes: unknown = JSON.parse(text);
    return [notes].flat();
  } catch {
    return [];
  }
}

// @FollowsBlueprint utils-pure-module
export function createDeviceNotes(storage: NoteStorage): DeviceNotes {
  const unwritten = new Map<string, string>();
  return {
    read: (name) => parseNotes(unwritten.get(name) ?? storage.getItem(name) ?? NO_NOTES),
    write: (name, notes) => {
      const text = JSON.stringify(notes);
      const isWritten = storage.setItem(name, text);
      if (isWritten) unwritten.delete(name);
      else unwritten.set(name, text);
    },
  };
}
