/** @Feature standings */

import { useTranslation } from 'react-i18next';
import { formatMonthDay } from '../../lib/day-label.utils';
import type { StandingsRecord } from '../../lib/queries/standings.queries';
import { Icon, type IconName } from '../atoms/Icon';
import { ListRow } from '../atoms/ListRow';
import { formatRecordValue, selectRecordLabelKey } from './records-list.core';

const ICON_BY_KIND: Readonly<Record<StandingsRecord['kind'], IconName>> = {
  'most-done-task': 'repeated',
  'rarest-task': 'rare',
  'best-ratio-task': 'ratio',
  'longest-streak': 'streak',
  'most-varied-member': 'tasks',
  'biggest-day': 'day',
};

interface RecordsListProps {
  readonly records: readonly StandingsRecord[];
}

// @FollowsBlueprint organism-presentational
export function RecordsList({ records }: RecordsListProps) {
  const { t } = useTranslation();
  return (
    <ul className="flex-auto bg-paper [--row-height:var(--record-height)]">
      {records.map((record) => {
        const isShared = record.sharedWith > 0;
        return (
          <ListRow
            key={record.kind}
            leading={<Icon name={ICON_BY_KIND[record.kind]} className="size-7 shrink-0" />}
            title={
              <>
                {record.holder.name}
                {isShared ? (
                  <span className="font-medium text-ink-mute">
                    {' '}
                    {t('standings.shared-with', { count: record.sharedWith })}
                  </span>
                ) : null}
              </>
            }
            detail={t(selectRecordLabelKey(record.kind), {
              day: 'day' in record ? formatMonthDay(record.day) : '',
            })}
            end={formatRecordValue(record)}
          />
        );
      })}
    </ul>
  );
}
