import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockLabel } from '../atoms/BlockLabel';
import { NextMeetingCard } from '../molecules/NextMeetingCard';
import { QueryState } from '../molecules/QueryState';
import { useDayPlan } from '../../lib/queries/day-plan.queries';
import { buildPageHref } from '../../lib/wikilinks.core';
import { countOtherMeetings, readWrittenTime, selectNextMeetingThatMatters } from './day-plan.core';

const EMPTY_LINE_CLASS_NAME = 'm-0 py-3 text-body-sm text-ink-muted';

// @FollowsBlueprint organism-query-owning
export function NextMeeting(): JSX.Element {
  const { t } = useTranslation();
  const dayPlan = useDayPlan();
  const [now] = useState(() => Date.now());
  const plan = dayPlan.data?.plan ?? null;
  const meeting = plan === null ? null : selectNextMeetingThatMatters(plan.meetings, now);
  const otherCount = plan === null ? null : countOtherMeetings(plan.meetings);
  return (
    <section>
      <BlockLabel>{t('today.meeting.label')}</BlockLabel>
      {dayPlan.data === undefined ? (
        <QueryState isPending={dayPlan.isPending} onRetry={() => void dayPlan.refetch()} />
      ) : plan === null ? (
        <p className={EMPTY_LINE_CLASS_NAME}>{t('today.meeting.no-plan')}</p>
      ) : meeting === null ? (
        <p className={EMPTY_LINE_CLASS_NAME}>{t('today.meeting.none-left')}</p>
      ) : (
        <NextMeetingCard
          time={readWrittenTime(meeting.startsAt)}
          title={meeting.title}
          othersLine={otherCount === null ? null : t('today.meeting.others', { count: otherCount })}
          href={meeting.prepPage === null ? null : buildPageHref(meeting.prepPage)}
        />
      )}
    </section>
  );
}
