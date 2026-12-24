/** @Feature songs */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollList } from '../atoms/ScrollList';
import type { LineupEditorMember } from './lineup-editor.core';
import { LineupMemberRow, type LineupMemberRowInstrument } from './LineupMemberRow';

export interface SongLineupFieldsProps {
  readonly members: readonly LineupEditorMember[];
  readonly instruments: readonly LineupMemberRowInstrument[];
  readonly lineup: Readonly<Record<string, readonly string[]>>;
  readonly onToggle: (memberId: string, instrumentId: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function SongLineupFields({
  members,
  instruments,
  lineup,
  onToggle,
}: SongLineupFieldsProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <ScrollList isMovedByPage label={t('catalog.defaultLineup')} className="flex flex-col gap-4">
      {members.map((member) => (
        <LineupMemberRow
          key={member.id}
          member={member}
          instruments={instruments}
          heldInstrumentIds={lineup[member.id] ?? []}
          onToggle={(instrumentId) => onToggle(member.id, instrumentId)}
        />
      ))}
    </ScrollList>
  );
}
