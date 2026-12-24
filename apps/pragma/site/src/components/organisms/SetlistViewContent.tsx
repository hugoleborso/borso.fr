/** @Feature setlists */

import type { JSX, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import { EmptyState } from '../molecules/EmptyState';
import { MemberChip } from '../molecules/MemberChip';
import type { LineupGrid } from './lineup-grid.core';
import { SetlistLineupGrid } from './SetlistLineupGrid';

export type SetlistViewName = 'songs' | 'lineup' | 'my-part';

export interface SetlistViewMember {
  readonly firstName: string;
  readonly color: string;
}

export interface SetlistViewContentProps {
  readonly view: SetlistViewName;
  readonly entriesList: ReactNode;
  readonly memberEntryIds: readonly string[];
  readonly shownMember: SetlistViewMember | undefined;
  readonly lineupGrid: LineupGrid;
  readonly lineupOutcome: ReadOutcome;
  readonly onOpenLineupCell: (entryId: string) => void;
  readonly onOpenMember: (memberId: string) => void;
}

// @FollowsBlueprint organism-presentational
export function SetlistViewContent(props: SetlistViewContentProps): JSX.Element {
  const { t } = useTranslation();
  const contentByView = {
    songs: props.entriesList,
    lineup: (
      <ReadStatus outcome={props.lineupOutcome}>
        {props.lineupGrid.columns.length === 0 ? (
          <EmptyState icon="members">{t('setlist.lineupEmpty')}</EmptyState>
        ) : (
          <SetlistLineupGrid
            grid={props.lineupGrid}
            onOpenCell={props.onOpenLineupCell}
            onOpenMember={props.onOpenMember}
          />
        )}
      </ReadStatus>
    ),
    'my-part': (
      <div className="flex flex-col gap-2">
        {props.shownMember === undefined ? null : (
          <div className="sticky top-(--below-page-header) z-10 bg-paper py-1">
            <MemberChip
              memberName={props.shownMember.firstName}
              memberColor={props.shownMember.color}
              size="md"
              withName
            />
          </div>
        )}
        {props.memberEntryIds.length === 0 ? (
          <EmptyState icon="members">{t('lineup.emptyForMember')}</EmptyState>
        ) : (
          props.entriesList
        )}
      </div>
    ),
  } as const;
  return <>{contentByView[props.view]}</>;
}
