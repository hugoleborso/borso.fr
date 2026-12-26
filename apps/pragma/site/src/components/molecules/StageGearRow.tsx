/** @Feature sessions */

import type { GearHolding } from '@domain/gear-status.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import {
  formatItemDetail,
  type StageGearItem,
  type StageMember,
} from '../../routes/sessions/gear-stage.core';
import { RecordName } from '../atoms/RecordName';
import { HolderSelect } from './HolderSelect';
import { InstalledCheckbox } from './InstalledCheckbox';
import { ListRow } from './ListRow';
import { ReadableText } from './ReadableText';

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
      <div className="relative isolate flex min-h-11 min-w-0 flex-col justify-center py-1.5">
        <ListRow
          isChevronShown={false}
          isCoveringItsRow
          aria-label={t('gear.stage.show', { label: item.label })}
          onClick={onSelect}
          className="min-h-0"
        >
          <RecordName
            name={item.label}
            lowPhoneLines="one"
            className="text-body wrap-anywhere stage-landscape:line-clamp-2"
          />
        </ListRow>
        <ReadableText
          name={item.label}
          text={formatItemDetail(item)}
          className="text-meta text-ink-soft"
        />
      </div>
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
