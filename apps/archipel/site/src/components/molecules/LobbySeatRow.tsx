import { clsx } from 'clsx';
import type { BotLevel, PlayerColour } from '@domain/game-settings.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { LobbySeatPresence } from '@site/lib/lobby-screen.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';

interface LobbySeatRowProps {
  readonly name: string;
  readonly colour: PlayerColour | null;
  readonly botLevel: BotLevel | null;
  readonly isHost: boolean;
  readonly isOwn: boolean;
  readonly presence: LobbySeatPresence;
  readonly isReady?: boolean;
}

// @FollowsBlueprint molecule-sized-to-the-fullest-table
export function LobbySeatRow({
  name,
  colour,
  botLevel,
  isHost,
  isOwn,
  presence,
  isReady = true,
}: LobbySeatRowProps) {
  const paint = colour === null ? null : paintPlayerColour(colour);
  const isSeated = presence === 'connected' || presence === 'bot';
  const isShownReady = isSeated && isReady;
  const isWaiting = presence === 'away' || (isSeated && !isReady);
  return (
    <li
      className={clsx('bg-well rounded-panel flex min-h-14 items-center gap-1.5 px-2.5', {
        'border-gold border-2': isOwn,
      })}
    >
      {paint === null ? (
        <span className="border-parchment-edge text-ink-soft inline-flex size-10 items-center justify-center rounded-full border-2 border-dashed">
          <GameIcon concept="ui.add-seat" size={18} />
        </span>
      ) : (
        <ColourDisc fill={paint.body} ink={paint.ink} size={40} isDashed={botLevel !== null}>
          {botLevel === null ? null : <GameIcon concept={`bot-level.${botLevel}`} size={20} />}
        </ColourDisc>
      )}
      <span
        className={clsx('font-display text-row min-w-0 flex-1 wrap-anywhere', {
          'text-ink-soft': presence === 'open',
        })}
      >
        {name}
      </span>
      {isHost ? <GameIcon concept="ui.host" size={18} className="text-gold-deep" /> : null}
      {isShownReady ? <GameIcon concept="marker.accept" size={20} className="text-yes" /> : null}
      {isWaiting ? <GameIcon concept="ui.waiting" size={18} className="text-ink-soft" /> : null}
    </li>
  );
}
