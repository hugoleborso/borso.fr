/** @Feature sessions */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { isExtremeName, selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import { type HolderTile, NOBODY_HOLDER_KEY } from '../../routes/sessions/gear-stage.core';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import { RecordName } from '../atoms/RecordName';

export interface HolderTileGroupProps {
  readonly tiles: readonly HolderTile[];
  readonly venueName: string;
  readonly pickedKey: string | null;
  readonly onPick: (holderKey: string | null) => void;
}

const NAME_CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'break-words',
  long: 'break-words text-label',
  longest: 'break-words text-label',
};

// @FollowsBlueprint molecule-presentational
export function HolderTileGroup({
  tiles,
  venueName,
  pickedKey,
  onPick,
}: HolderTileGroupProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t('gear.stage.holdersLabel')}
      className="grid grid-cols-3 gap-1.5"
    >
      {tiles.map((tile) => {
        const isNobody = tile.holderKey === NOBODY_HOLDER_KEY;
        const otherName = isNobody ? t('gear.stage.nobody') : venueName;
        const name = tile.member?.firstName ?? otherName;
        const isPicked = tile.holderKey === pickedKey;
        return (
          <Chip
            key={tile.holderKey}
            pressed={isPicked}
            onPress={() => onPick(isPicked ? null : tile.holderKey)}
            aria-label={t('gear.stage.tile', {
              name,
              installed: tile.installedCount,
              total: tile.totalCount,
            })}
            className="min-w-0 flex-col items-stretch gap-1 rounded-md px-2 py-1.5 text-left leading-tight whitespace-normal"
          >
            <span
              className={composeClassName(
                isExtremeName(name) && 'low-phone:flex low-phone:items-baseline low-phone:gap-1',
                NAME_CLASS_BY_SIZE[selectTitleSize(name)],
              )}
            >
              <RecordName name={name} keptLines="one" className="inline" />{' '}
              <span className="font-mono tabular-nums low-phone:shrink-0">
                {tile.installedCount}/{tile.totalCount}
              </span>
            </span>
            <span
              aria-hidden="true"
              className="mt-auto h-1 overflow-hidden rounded-sm bg-rule-strong"
            >
              <span
                className="block h-full bg-good"
                style={{ width: `${tile.installedPercent}%` }}
              />
            </span>
          </Chip>
        );
      })}
    </div>
  );
}
