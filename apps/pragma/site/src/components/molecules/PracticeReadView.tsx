/** @Feature sessions */

import { useTranslation } from 'react-i18next';
import { Card } from '../atoms/Card';
import { composeClassName } from '../atoms/class-name.utils';
import { Select } from '../atoms/Select';
import { formatSessionDate } from '../../lib/formatters.utils';

export interface PracticeReadViewSession {
  readonly id: string;
  readonly date: string;
  readonly venue: string | null;
  readonly preparedConcertId: string | null;
}

export interface PracticeReadViewProps {
  readonly session: PracticeReadViewSession;
  readonly upcomingConcerts: readonly PracticeReadViewSession[];
  readonly onChangePreparedConcert: (concertId: string | null) => void;
  readonly language: string;
}

const LABEL_CLASS = 'text-label tracking-wider uppercase text-ink-soft font-medium';
const SELECT_ID = 'practice-prepared-concert';
const NO_CONCERT_VALUE = '';

// @FollowsBlueprint organism-presentational
export function PracticeReadView({
  session,
  upcomingConcerts,
  onChangePreparedConcert,
  language,
}: PracticeReadViewProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <Card>
      <label htmlFor={SELECT_ID} className={composeClassName(LABEL_CLASS, 'mb-2.5 block')}>
        {t('sessions.preparedConcert')}
      </label>
      <Select
        id={SELECT_ID}
        value={session.preparedConcertId ?? NO_CONCERT_VALUE}
        options={[
          { value: NO_CONCERT_VALUE, label: '—' },
          ...upcomingConcerts.map((concert) => ({
            value: concert.id,
            label: `${formatSessionDate(concert.date, language)} — ${concert.venue ?? '—'}`,
          })),
        ]}
        onSelect={(concertId) =>
          onChangePreparedConcert(concertId === NO_CONCERT_VALUE ? null : concertId)
        }
      />
    </Card>
  );
}
