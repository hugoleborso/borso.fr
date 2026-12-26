/** @Feature standings */

import { useTranslation } from 'react-i18next';
import { getPortraitAddress } from '../../lib/api.client';
import type { WaitingMember } from '../../lib/queries/standings.queries';
import { ListRow } from '../atoms/ListRow';
import { Portrait } from '../atoms/Portrait';

interface GoalListProps {
  readonly members: readonly WaitingMember[];
  readonly ownMemberId: string;
}

// @FollowsBlueprint organism-presentational
export function GoalList({ members, ownMemberId }: GoalListProps) {
  const { t } = useTranslation();
  if (members.length === 0) return null;
  return (
    <section
      aria-label={t('standings.goals')}
      className="flex min-h-0 flex-col bg-paper lg:max-h-full"
    >
      <h2 className="flex min-h-11 items-center bg-ink px-5 text-[0.9375rem] font-bold text-paper lg:min-h-12 lg:text-base">
        {t('standings.goals')}
      </h2>
      <ul
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the countdown, the goals of the members
        className="scroll-shadows min-h-0 overflow-y-auto [--row-color:transparent] [--row-height:2.8125rem] lg:grid lg:grid-cols-2 lg:[--row-height:3.5rem]"
      >
        {members.map(({ memberId, pseudo, photoVersion, goalPoints }) => (
          <ListRow
            key={memberId}
            leading={
              <Portrait
                size="sm"
                pseudo={pseudo}
                photoAddress={getPortraitAddress({ id: memberId, photoVersion })}
              />
            }
            title={pseudo}
            end={goalPoints}
            isCurrent={memberId === ownMemberId}
          />
        ))}
      </ul>
    </section>
  );
}
