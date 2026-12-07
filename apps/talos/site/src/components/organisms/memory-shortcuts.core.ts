import type { ParseKeys } from 'i18next';
import type { IconName } from '../atoms/Icon';
import type { DiscussionSubjectReference } from '../../lib/discussion-subject.core';
import { ROUTINE_RUN_LIST_PATH } from '../../lib/routine-run.core';

export type MemoryShortcutKey =
  | 'commitments'
  | 'drafts'
  | 'relations'
  | 'recurring'
  | 'runs'
  | 'history';

export interface MemoryShortcut {
  readonly key: MemoryShortcutKey;
  readonly to: string;
  readonly icon: IconName;
  readonly labelKey: ParseKeys;
  readonly subject?: DiscussionSubjectReference;
}

export interface ShortcutCounts {
  readonly awaitedCommitmentCount: number | undefined;
  readonly owedCommitmentCount: number | undefined;
  readonly readyDraftCount: number | undefined;
  readonly reconnectCount: number | undefined;
  readonly dueRecurringTaskCount: number | undefined;
}

export interface ShortcutCountPart {
  readonly key: ParseKeys;
  readonly count: number;
}

interface CountReading {
  readonly key: ParseKeys;
  readonly read: (counts: ShortcutCounts) => number | undefined;
}

export const MEMORY_SHORTCUTS: readonly MemoryShortcut[] = [
  {
    key: 'commitments',
    to: '/commitments',
    icon: 'awaited',
    labelKey: 'memory.shortcuts.commitments',
    subject: { kind: 'folder', path: 'engagements' },
  },
  {
    key: 'drafts',
    to: '/drafts',
    icon: 'edit',
    labelKey: 'memory.shortcuts.drafts',
    subject: { kind: 'folder', path: 'etat/brouillons' },
  },
  {
    key: 'relations',
    to: '/relations',
    icon: 'users',
    labelKey: 'memory.shortcuts.relations',
    subject: { kind: 'relations' },
  },
  {
    key: 'recurring',
    to: '/recurring',
    icon: 'repeat',
    labelKey: 'memory.shortcuts.recurring',
    subject: { kind: 'recurring' },
  },
  { key: 'runs', to: ROUTINE_RUN_LIST_PATH, icon: 'send', labelKey: 'memory.shortcuts.runs' },
  {
    key: 'history',
    to: '/history',
    icon: 'activity',
    labelKey: 'memory.shortcuts.history',
    subject: { kind: 'folder', path: 'journal' },
  },
];

const COUNT_READINGS: Readonly<Record<MemoryShortcutKey, readonly CountReading[]>> = {
  commitments: [
    { key: 'memory.shortcuts.awaited', read: (counts) => counts.awaitedCommitmentCount },
    { key: 'memory.shortcuts.owed', read: (counts) => counts.owedCommitmentCount },
  ],
  drafts: [{ key: 'memory.shortcuts.ready', read: (counts) => counts.readyDraftCount }],
  relations: [{ key: 'memory.shortcuts.reconnect', read: (counts) => counts.reconnectCount }],
  recurring: [{ key: 'memory.shortcuts.overdue', read: (counts) => counts.dueRecurringTaskCount }],
  runs: [],
  history: [],
};

function isCounted(part: {
  readonly key: ParseKeys;
  readonly count: number | undefined;
}): part is ShortcutCountPart {
  return part.count !== undefined;
}

// @FollowsBlueprint core-decision
export function selectShortcutCountLine(
  key: MemoryShortcutKey,
  counts: ShortcutCounts,
): readonly ShortcutCountPart[] | null {
  const parts = COUNT_READINGS[key].map((reading) => ({
    key: reading.key,
    count: reading.read(counts),
  }));
  const countedParts = parts.filter(isCounted);
  return countedParts.length === 0 || countedParts.length < parts.length ? null : countedParts;
}
