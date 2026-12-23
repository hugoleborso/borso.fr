import type { PlayerColour } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { MOMENT_KIND_KEY, type MomentKind } from '@site/lib/history/history-keys.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useTranslation } from 'react-i18next';

interface KeyMomentRowProps {
  readonly turn: number;
  readonly kind: MomentKind;
  readonly name: string;
  readonly colour: PlayerColour;
}

// @FollowsBlueprint molecule-presentational
export function KeyMomentRow({ turn, kind, name, colour }: KeyMomentRowProps) {
  const { t } = useTranslation('history');
  const paint = paintPlayerColour(colour);
  return (
    <li className="bg-well rounded-panel flex min-h-10 shrink-0 items-center gap-1.5 px-2 py-1 text-sm">
      <span className="font-display text-ink-soft text-caption shrink-0 leading-5">
        {t('summary.turn', { turn })}
      </span>
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full border"
        style={{ backgroundColor: paint.fill, borderColor: paint.edge }}
      />
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5">
        <span className="font-display line-clamp-2 max-w-full wrap-anywhere">{name}</span>
        <span className="text-ink-soft flex items-center gap-1.5">
          <GameIcon
            concept={kind === 'victory' ? 'marker.victory-point' : `award.${kind}`}
            size={18}
          />
          {t(MOMENT_KIND_KEY[kind])}
        </span>
      </span>
    </li>
  );
}
