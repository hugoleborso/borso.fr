import { clsx } from 'clsx';
import type { BotLevel, PlayerColour } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { SeatFace } from '@site/components/molecules/SeatFace';
import {
  type LobbySeatMark,
  type LobbySeatPresence,
  selectLobbySeatMark,
} from '@site/lib/lobby-screen.core';
import type { ReactNode } from 'react';

interface LobbySeatRowProps {
  readonly name: string;
  readonly colour: PlayerColour | null;
  readonly botLevel: BotLevel | null;
  readonly isHost: boolean;
  readonly isOwn: boolean;
  readonly presence: LobbySeatPresence;
  readonly isReady?: boolean;
}

const MARK_ICONS: Readonly<Record<LobbySeatMark, ReactNode>> = {
  ready: <GameIcon concept="marker.accept" size={20} className="text-yes" />,
  waiting: <GameIcon concept="ui.waiting" size={18} className="text-ink-soft" />,
};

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
  const mark = selectLobbySeatMark(presence, isReady);
  return (
    <li
      className={clsx('bg-well rounded-panel flex min-h-14 items-center gap-1.5 px-2.5', {
        'border-sun border-2': isOwn,
      })}
    >
      {colour === null ? (
        <span className="border-hairline text-ink-soft inline-flex size-10 items-center justify-center rounded-full border-2 border-dashed">
          <GameIcon concept="ui.add-seat" size={18} />
        </span>
      ) : (
        <SeatFace colour={colour} isBot={botLevel !== null} size={40} />
      )}
      <span
        className={clsx('text-row min-w-0 flex-1 wrap-anywhere', {
          'text-ink-soft': presence === 'open',
        })}
      >
        {name}
      </span>
      {botLevel === null ? null : (
        <GameIcon concept={`bot-level.${botLevel}`} size={20} className="text-ink-soft" />
      )}
      {isHost ? <GameIcon concept="ui.host" size={18} className="text-sun-deep" /> : null}
      {mark === null ? null : MARK_ICONS[mark]}
    </li>
  );
}
