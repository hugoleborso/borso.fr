/** @Feature practice-mode */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { useSessionsList } from '../../lib/queries/sessions.queries';
import type { ListedTake } from '../../lib/queries/takes.queries';
import { takeQueue } from '../../lib/take-queue.setup';
import { TakeList, type TakeListProps } from './TakeList';
import { TakeSheet } from './TakeSheet';

export interface PracticeTakesProps {
  readonly rows: TakeListProps['rows'];
  readonly outcome: TakeListProps['outcome'];
  readonly selectedTake: ListedTake | null;
  readonly songTitle: string;
  readonly onSelect: (takeId: string | null) => void;
}

// @FollowsBlueprint organism-query-owning
export function PracticeTakes(props: PracticeTakesProps): JSX.Element {
  const { t } = useTranslation();
  const sessionsQuery = useSessionsList();
  const { selectedTake, onSelect } = props;
  return (
    <section
      className="flex min-h-20.5 flex-col gap-1.5 short-screen:min-h-15 low-phone:min-h-19 low-phone:gap-0"
      aria-labelledby="practice-takes-title"
    >
      <h2
        id="practice-takes-title"
        className="m-0 text-label font-medium text-ink-soft uppercase short-screen:sr-only low-phone:not-sr-only"
      >
        {t('practice.takesTitle')}
      </h2>
      <div
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the takes, the one list of a page that does not scroll
        className="min-h-15 overflow-y-auto"
      >
        <TakeList
          page="session"
          rows={props.rows}
          sessions={sessionsQuery.data?.sessions}
          selectedTakeId={selectedTake?.id ?? null}
          onSelect={onSelect}
          onRetry={(takeId) => void takeQueue.retry(takeId)}
          outcome={props.outcome}
        />
      </div>
      {selectedTake === null ? null : (
        <TakeSheet
          key={selectedTake.id}
          take={selectedTake}
          songTitle={props.songTitle}
          onClose={() => onSelect(null)}
        />
      )}
    </section>
  );
}
