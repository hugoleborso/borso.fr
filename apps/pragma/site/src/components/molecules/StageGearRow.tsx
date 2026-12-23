/** @Feature sessions */

import type { GearHolding } from '@domain/gear-status.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import {
  formatItemDetail,
  type StageGearItem,
  type StageMember,
} from '../../routes/sessions/gear-stage.core';
import { HolderSelect } from './HolderSelect';
import { InstalledCheckbox } from './InstalledCheckbox';
import { ListRow } from './ListRow';

export interface StageGearRowProps {
  readonly item: StageGearItem;
  readonly members: readonly StageMember[];
  readonly venueName: string;
  readonly onSelect: () => void;
  readonly onHoldingChange: (holding: GearHolding) => void;
  readonly onInstalledChange: (isInstalled: boolean) => void;
}

// @FollowsBlueprint molecule-presentational
export function StageGearRow({
  item,
  members,
  venueName,
  onSelect,
  onHoldingChange,
  onInstalledChange,
}: StageGearRowProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <li className="grid min-h-14 grid-cols-[minmax(0,1fr)_7.5rem_2.75rem] items-center gap-1.5 border-b border-rule">
      <ListRow
        isChevronShown={false}
        aria-label={t('gear.stage.show', { label: item.label })}
        onClick={onSelect}
        className="min-w-0 flex-col items-start justify-center gap-0 py-1.5"
      >
        <span className="text-body">{item.label}</span>
        <span className="max-w-full break-words text-meta text-ink-soft">
          {formatItemDetail(item)}
        </span>
      </ListRow>
      <HolderSelect
        label={t('gear.stage.holderOf', { label: item.label })}
        holding={item}
        members={members}
        venueName={venueName}
        onChange={onHoldingChange}
      />
      <InstalledCheckbox
        label={t('gear.stage.isInstalled', { label: item.label })}
        isInstalled={item.isInstalled}
        onChange={onInstalledChange}
      />
    </li>
  );
}
