/** @Feature team */

import type { CompetitionPhase } from '@domain/competition.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getPortraitAddress } from '../../lib/api.client';
import { useTeam } from '../../lib/queries/members.queries';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../atoms/ListRow';
import { Portrait } from '../atoms/Portrait';
import { LoadFailure } from './LoadFailure';
import { canManageMember, selectRightLabelKey } from './team-member.core';
import { TeamMemberSheet } from './TeamMemberSheet';

interface TeamPanelProps {
  readonly ownId: string;
  readonly phase: CompetitionPhase;
}

// @FollowsBlueprint organism-mutation-panel
export function TeamPanel({ ownId, phase }: TeamPanelProps) {
  const { t } = useTranslation();
  const team = useTeam();
  const [openedId, setOpenedId] = useState<string | null>(null);
  if (team.data === undefined) {
    return team.isError ? <LoadFailure onRetry={() => void team.refetch()} /> : null;
  }
  const { members } = team.data;
  const opened = members.find((member) => member.id === openedId);

  return (
    <>
      <ul>
        {members.map((member) => {
          const isManageable = canManageMember(member, { ownId, phase });
          const rightLabelKey = selectRightLabelKey(member);
          return (
            <ListRow
              key={member.id}
              leading={
                <Portrait pseudo={member.pseudo} photoAddress={getPortraitAddress(member)} />
              }
              title={member.pseudo}
              detail={rightLabelKey === null ? undefined : t(rightLabelKey)}
              end={isManageable ? <Icon name="open" /> : undefined}
              onOpen={
                isManageable
                  ? () => {
                      setOpenedId(member.id);
                    }
                  : undefined
              }
            />
          );
        })}
      </ul>
      {opened === undefined ? null : (
        <TeamMemberSheet
          key={opened.id}
          member={opened}
          onClose={() => {
            setOpenedId(null);
          }}
        />
      )}
    </>
  );
}
