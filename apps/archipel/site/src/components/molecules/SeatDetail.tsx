import { clsx } from 'clsx';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { TermsLine } from '@site/components/molecules/TermsLine';
import { selectBotLabelKey } from '@site/lib/game-labels.core';
import type { PanelState } from '@site/lib/game-screen.core';
import { listDetailCells } from '@site/lib/seat-detail.core';
import { useSpokenTerms } from '@site/lib/spoken-names.hook';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useTranslation } from 'react-i18next';

interface SeatDetailProps {
  readonly panel: PanelState;
  readonly name: string;
}

// @FollowsBlueprint molecule-presentational
export function SeatDetail({ panel, name }: SeatDetailProps) {
  const { t } = useTranslation('game');
  const spokenTerms = useSpokenTerms();
  const paint = paintPlayerColour(panel.colour);
  return (
    <div
      className="bg-parchment rounded-panel shadow-panel animate-pop overflow-hidden"
      data-seat-detail={panel.seat}
    >
      <div
        className="flex min-h-9 items-center gap-2 px-3 text-lg font-semibold"
        style={{ backgroundColor: paint.body, color: paint.ink }}
      >
        <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
        {panel.botLevel === null ? null : (
          <span role="img" aria-label={t(selectBotLabelKey(panel.botLevel))}>
            <GameIcon concept={`bot-level.${panel.botLevel}`} size={18} />
          </span>
        )}
        <span
          role="img"
          aria-label={t(panel.isConnected ? 'sheet.connected' : 'sheet.disconnected')}
        >
          <GameIcon concept={panel.isConnected ? 'ui.connected' : 'ui.disconnected'} size={18} />
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5 p-2">
        {listDetailCells(panel).map((cell) => (
          <span
            key={cell.concept}
            role="img"
            aria-label={t(cell.labelKey, { count: cell.value })}
            className={clsx(
              'rounded-card flex h-10 items-center justify-center gap-1.5 text-lg',
              cell.isGold === true ? 'bg-gold text-gold-ink' : 'bg-paper-row/70',
            )}
          >
            <ConceptIcon concept={cell.concept} colour={panel.colour} size={18} />
            {cell.value}
          </span>
        ))}
      </div>
      {panel.counter === null ? null : (
        <div className="bg-paper-row/70 rounded-card mx-2 mb-2 flex min-h-10 items-center justify-center px-2 py-1">
          <TermsLine
            terms={panel.counter}
            label={t('trade.counterReceived', { name, ...spokenTerms(panel.counter) })}
          />
        </div>
      )}
    </div>
  );
}
