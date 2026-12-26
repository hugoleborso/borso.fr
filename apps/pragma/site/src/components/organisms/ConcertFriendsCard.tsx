/** @Feature sessions */

import { type JSX, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import {
  useAreFriendsOutOfReach,
  useConcertRegistrations,
} from '../../lib/queries/concert-friends.queries';
import {
  computeSharePercent,
  isCapacityKnown,
  parseFriendsCounts,
  tallyFriends,
} from '../../routes/sessions/friends-count.core';
import { Card } from '../atoms/Card';
import { composeClassName } from '../atoms/class-name.utils';
import { MemberMark } from '../atoms/MemberMark';
import { RecordName } from '../atoms/RecordName';
import { OfflineStandIn } from '../atoms/OfflineStandIn';

export interface ConcertFriendsCardMember {
  readonly id: string;
  readonly firstName: string;
  readonly color: string;
}

export interface ConcertFriendsCardSession {
  readonly id: string;
  readonly capacity: number | null;
  readonly friendsCountPerMember: unknown;
}

export interface ConcertFriendsCardProps {
  readonly session: ConcertFriendsCardSession;
  readonly members: readonly ConcertFriendsCardMember[];
}

const LABEL_CLASS = 'text-label tracking-wider uppercase text-ink-soft font-medium';
const ROW_CLASS = 'flex items-center gap-x-2';
const MEMBER_ROW_CLASS = 'flex-wrap content-start';
const NAME_CLASS = 'flex min-w-0 items-center gap-1.5 text-meta text-ink';
const TRACK_CLASS = 'relative h-2.5 min-w-0 flex-1';
const BAR_CLASS = 'absolute inset-y-0 left-0 h-full min-h-0 min-w-0 rounded-sm px-0';
const EXPECTED_BAR_CLASS = 'size-auto border-[1.5px] border-dashed';
const COUNT_CLASS = 'text-right font-mono text-meta';
const LEGEND_SWATCH_CLASS = 'h-2 w-4.5 rounded-cover';
const NO_REGISTRATIONS: readonly never[] = [];

// @FollowsBlueprint organism-query-owning
export function ConcertFriendsCard({ session, members }: ConcertFriendsCardProps): JSX.Element {
  const { t } = useTranslation();
  const { capacity } = session;
  const registrationsQuery = useConcertRegistrations(session.id);
  const registrations = registrationsQuery.data?.registrations ?? NO_REGISTRATIONS;
  const tally = useMemo(
    () =>
      tallyFriends({
        members,
        expectedCounts: parseFriendsCounts(session.friendsCountPerMember),
        registrations,
      }),
    [members, session, registrations],
  );
  const isOutOfReach = useAreFriendsOutOfReach(session.id);
  const outcome = isOutOfReach ? 'unread' : selectReadOutcome([registrationsQuery]);
  const isCounted = outcome === 'read';
  const isVenueFillShown = isCapacityKnown(capacity);
  return (
    <Card className="flex min-h-48 flex-col gap-2 p-3 sm:p-4">
      <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-x-3">
        <span className={LABEL_CLASS}>{t('sessions.friendsCountPerMember')}</span>
        {isCounted ? (
          <span className="flex gap-3 text-meta text-ink-soft">
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={composeClassName(LEGEND_SWATCH_CLASS, 'bg-ink-soft')}
              />
              <span>
                <b className="font-semibold text-ink">{tally.registeredTotal}</b>{' '}
                {t('sessions.friendsRegistered', { count: tally.registeredTotal })}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={composeClassName(
                  LEGEND_SWATCH_CLASS,
                  'border-[1.5px] border-dashed border-ink-soft',
                )}
              />
              {tally.expectedTotal} {t('sessions.friendsExpected', { count: tally.expectedTotal })}
            </span>
          </span>
        ) : null}
      </div>
      {isOutOfReach ? <OfflineStandIn className="flex-1" /> : null}
      <ReadStatus outcome={outcome}>
        <ul
          aria-label={t('sessions.friendsCountPerMember')}
          // eslint-disable-next-line borso/no-vertical-scroll-container -- the members, the one list of a tab whose page does not scroll
          className="m-0 grid min-h-0 list-none grid-cols-2 gap-x-3 gap-y-1.5 overflow-y-auto p-0"
        >
          {tally.rows.map(({ member, ...row }) => (
            <li key={member.id} className={composeClassName(ROW_CLASS, MEMBER_ROW_CLASS)}>
              <span className={composeClassName(NAME_CLASS, 'basis-full')}>
                <MemberMark color={member.color} shape="dot" />
                <RecordName name={member.firstName} keptLines="one" />
              </span>
              <div className={TRACK_CLASS} aria-hidden="true">
                {row.isExpectedShown ? (
                  <MemberMark
                    color={member.color}
                    shape="ring"
                    className={composeClassName(BAR_CLASS, EXPECTED_BAR_CLASS)}
                    style={{ width: `${row.expectedPercent}%` }}
                  />
                ) : null}
                <MemberMark
                  color={member.color}
                  shape="cell"
                  className={BAR_CLASS}
                  style={{ width: `${row.registeredPercent}%` }}
                />
              </div>
              <span className={COUNT_CLASS}>
                <b className="font-semibold text-ink">{row.registered}</b>
                <span className="text-ink-soft"> / {row.expected}</span>
              </span>
            </li>
          ))}
          <li
            className={composeClassName(
              ROW_CLASS,
              'col-span-2 border-t border-dashed border-rule pt-1.5',
            )}
          >
            <span className={NAME_CLASS}>
              <span className="size-2.5 shrink-0 rounded-pill bg-rule-strong" />
              <span className="break-words">{t('sessions.friendsNoPreference')}</span>
            </span>
            <div className={TRACK_CLASS} aria-hidden="true">
              <span
                className={composeClassName(BAR_CLASS, 'bg-rule-strong')}
                style={{ width: `${tally.noPreferencePercent}%` }}
              />
            </div>
            <span className={COUNT_CLASS}>
              <b className="font-semibold text-ink">{tally.noPreferenceCount}</b>
            </span>
          </li>
        </ul>
        {isVenueFillShown ? (
          <div className="flex shrink-0 justify-between border-t border-rule pt-2 text-meta">
            <span className="text-ink-soft">{t('sessions.friendsVenueFill')}</span>
            <span className="font-mono">
              {Math.round(computeSharePercent(tally.registeredTotal, capacity))}% ·{' '}
              {tally.registeredTotal}/{capacity}
            </span>
          </div>
        ) : null}
      </ReadStatus>
    </Card>
  );
}
