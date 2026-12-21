import type { PlayerColour } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { MOMENT_KIND_KEY, type MomentKind } from '@site/lib/history/history-keys.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useTranslation } from 'react-i18next';

interface KeyMomentRowProps {
  readonly turn: number;
  readonly kind: MomentKind;
  readonly nickname: string;
  readonly colour: PlayerColour;
}

// @FollowsBlueprint molecule-presentational
export function KeyMomentRow({ turn, kind, nickname, colour }: KeyMomentRowProps) {
  const { t } = useTranslation('history');
  const paint = paintPlayerColour(colour);
  return (
    <li className="bg-parchment-off/60 rounded-panel flex min-h-10 items-center gap-1.5 px-2 text-sm">
      <span className="font-display text-ink-soft w-9 shrink-0">{t('summary.turn', { turn })}</span>
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full border"
        style={{ backgroundColor: paint.fill, borderColor: paint.edge }}
      />
      <span className="font-display truncate">{nickname || t('bot')}</span>
      <GameIcon concept={kind === 'victory' ? 'marker.victory-point' : `award.${kind}`} size={18} />
      <span className="text-ink-soft truncate">{t(MOMENT_KIND_KEY[kind])}</span>
    </li>
  );
}
