import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockLabel } from '../atoms/BlockLabel';
import { ShortcutTile } from '../molecules/ShortcutTile';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { useRecurringTasks } from '../../lib/queries/recurring-tasks.queries';
import { useToday } from '../../lib/queries/today.queries';
import { MEMORY_SHORTCUTS, selectShortcutCountLine } from './memory-shortcuts.core';
import { countDueTasksOnceLoaded } from './recurring-task-board.core';

// @FollowsBlueprint organism-query-owning
export function MemoryShortcuts(): JSX.Element {
  const { t } = useTranslation();
  const today = useToday();
  const recurring = useRecurringTasks();
  const counts = {
    awaitedCommitmentCount: today.data?.commitmentCounts.awaited,
    owedCommitmentCount: today.data?.commitmentCounts.owed,
    readyDraftCount: today.data?.readyDraftCount,
    reconnectCount: today.data?.reconnectCount,
    dueRecurringTaskCount: countDueTasksOnceLoaded(recurring.data?.tasks),
  };
  return (
    <nav aria-label={t('memory.shortcuts.title')}>
      <BlockLabel>{t('memory.shortcuts.title')}</BlockLabel>
      <div className="grid grid-cols-2 gap-2">
        {MEMORY_SHORTCUTS.map((shortcut) => {
          const label = t(shortcut.labelKey);
          const { subject } = shortcut;
          return (
            <ShortcutTile
              key={shortcut.key}
              to={shortcut.to}
              icon={shortcut.icon}
              label={label}
              counts={
                selectShortcutCountLine(shortcut.key, counts)?.map((part) => ({
                  text: t(part.key, { count: part.count }),
                  isZero: part.count === 0,
                })) ?? null
              }
              {...(subject === undefined
                ? {}
                : { onLongPress: () => openActionSheet({ title: label, subject }) })}
            />
          );
        })}
      </div>
    </nav>
  );
}
