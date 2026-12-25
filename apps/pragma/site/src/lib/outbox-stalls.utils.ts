import { z } from 'zod';
import type { DeviceNotes } from './device-notes.utils';

export interface StallLog {
  readonly noteStalled: (root: string, stalledAt: number) => void;
  readonly forget: (root: string) => void;
  readonly hasStalledElsewhere: (root: string, since: number) => boolean;
}

const STALLED = 'pragma.outbox-stalled';
const stallsSchema = z.array(z.object({ tab: z.string(), at: z.number() })).catch([]);

function nameNote(root: string): string {
  return `${STALLED}.${root}`;
}

// @FollowsBlueprint utils-pure-module
export function createStallLog(notes: DeviceNotes, tab: string): StallLog {
  const list = (root: string) => stallsSchema.parse(notes.read(nameNote(root)));
  return {
    noteStalled: (root, stalledAt) => notes.write(nameNote(root), [{ tab, at: stalledAt }]),
    forget: (root) => {
      const isNoted = list(root).length > 0;
      if (isNoted) notes.write(nameNote(root), []);
    },
    hasStalledElsewhere: (root, since) =>
      list(root).some((stall) => stall.tab !== tab && stall.at >= since),
  };
}
