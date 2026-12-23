/** @Feature auth */

import { CALENDAR_FEEDS_PER_MEMBER_MAX } from '@domain/input-limits.core';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { scrollIntoViewWhenAddressed } from '../../lib/anchor-scroll.adapter';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import {
  useAddCalendarFeed,
  useRemoveCalendarFeed,
  useSignedInMember,
} from '../../lib/queries/me.queries';
import { Card } from '../atoms/Card';
import { FailureSentence } from '../molecules/FailureSentence';
import { ReadStatus } from '../molecules/ReadStatus';
import { CalendarFeedForm } from './CalendarFeedForm';
import { CALENDAR_SECTION_ID, selectCalendarFeedRefusalKey } from './calendar-feed-form.utils';

// @FollowsBlueprint organism-query-owning
export function CalendarFeedCard(): JSX.Element {
  const { t } = useTranslation();
  const member = useSignedInMember();
  const addCalendarFeed = useAddCalendarFeed();
  const removeCalendarFeed = useRemoveCalendarFeed();
  const [calendarFeedMessage, setCalendarFeedMessage] = useState<string | null>(null);
  const refusalKey = selectCalendarFeedRefusalKey(addCalendarFeed.error);
  return (
    <Card
      id={CALENDAR_SECTION_ID}
      ref={scrollIntoViewWhenAddressed}
      className="p-4 sm:p-6 scroll-mt-4"
    >
      <ReadStatus outcome={selectReadOutcome([member])}>
        <CalendarFeedForm
          feeds={member.data?.calendarFeeds ?? []}
          message={calendarFeedMessage}
          refusal={
            refusalKey === null ? null : (
              <FailureSentence error={addCalendarFeed.error}>
                {t(refusalKey, { count: CALENDAR_FEEDS_PER_MEMBER_MAX })}
              </FailureSentence>
            )
          }
          isRemoving={removeCalendarFeed.isPending}
          onSave={async (address) => {
            setCalendarFeedMessage(null);
            try {
              await addCalendarFeed.mutateAsync({ address });
              setCalendarFeedMessage(t('account.calendarFeedSaved'));
              return 'saved';
            } catch {
              return 'refused';
            }
          }}
          onRemove={(feedId) => {
            setCalendarFeedMessage(null);
            addCalendarFeed.reset();
            removeCalendarFeed.mutate(
              { id: feedId },
              {
                onSuccess: () => setCalendarFeedMessage(t('account.calendarFeedRemoved')),
              },
            );
          }}
        />
      </ReadStatus>
    </Card>
  );
}
