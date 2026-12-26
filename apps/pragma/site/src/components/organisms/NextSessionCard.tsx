/** @Feature home */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { ReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import { Card } from '../atoms/Card';
import { Icon } from '../atoms/Icon';
import { Overline } from '../atoms/Overline';
import { RecordName } from '../atoms/RecordName';

export interface NextConcertLine {
  readonly dateLabel: string;
  readonly venue: string | null;
  readonly path: string;
}

export interface NextSessionCardProps {
  readonly isConcert: boolean;
  readonly dateLabel: string;
  readonly sessionPath: string;
  readonly venue: string | null;
  readonly setlistName: string | null;
  readonly setlistOutcome: ReadOutcome;
  readonly songCount: number | null;
  readonly totalLabel: string | null;
  readonly nextConcert: NextConcertLine | null;
}

// @FollowsBlueprint organism-presentational
export function NextSessionCard(props: NextSessionCardProps): JSX.Element {
  const { t } = useTranslation();
  const setlistFacts = [
    props.songCount === null ? null : t('setlist.songCount', { count: props.songCount }),
    props.totalLabel,
  ].filter((fact) => fact !== null);
  return (
    <section aria-label={t('home.nextSession')}>
      <Card className="flex flex-col gap-1.5 px-4 py-3 low-phone:gap-0 low-phone:py-1 sm:gap-2 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <Overline>{t('home.nextSession')}</Overline>
          <span className="flex items-center gap-2 text-label tracking-wider uppercase text-ink-soft">
            <Icon name={props.isConcert ? 'audience' : 'sessions'} />
            {t(props.isConcert ? 'sessions.kindConcert' : 'sessions.kindPractice')}
          </span>
        </div>
        <Link
          to={props.sessionPath}
          className="-my-2 flex min-h-11 items-center justify-between gap-2 font-display text-title leading-tight text-ink no-underline"
        >
          {props.dateLabel}
          <Icon name="chevR" className="shrink-0 text-ink-faint" />
        </Link>
        {props.venue === null ? null : (
          <RecordName
            name={props.venue}
            keptLines="one"
            isInList={false}
            className="text-meta text-ink-soft"
          />
        )}
        {props.setlistName === null ? (
          <ReadStatus outcome={props.setlistOutcome}>
            <p className="m-0 text-meta text-ink-soft">{t('home.noSetlist')}</p>
          </ReadStatus>
        ) : (
          <div className="flex min-w-0 items-center gap-2 border-t border-rule pt-2 low-phone:pt-1 text-meta text-ink">
            <Icon name="setlist" className="shrink-0 text-ink-soft" />
            <RecordName
              name={props.setlistName}
              keptLines="one"
              isInList={false}
              className="font-medium"
            />
            <span className="shrink-0 text-ink-soft">{setlistFacts.join(' · ')}</span>
          </div>
        )}
        {props.nextConcert === null ? null : (
          <Link
            to={props.nextConcert.path}
            className="-mb-2 low-phone:-mb-1 flex min-h-11 min-w-0 items-center gap-2 border-t border-rule pt-2 text-meta text-ink no-underline"
          >
            <Icon name="audience" className="shrink-0 text-accent" />
            <span className="shrink-0 font-medium">{t('nextConcert.label')}</span>
            <RecordName
              isInList={false}
              name={[props.nextConcert.dateLabel, props.nextConcert.venue]
                .filter((part) => part !== null)
                .join(' · ')}
              className="wrap-anywhere text-ink-soft"
            />
            <Icon name="chevR" className="ml-auto shrink-0 text-ink-faint" />
          </Link>
        )}
      </Card>
    </section>
  );
}
