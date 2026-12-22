import { clsx } from 'clsx';
import type { PlayerColour } from '@domain/game-settings.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { selectCardConcept } from '@site/lib/game-hand.core';
import { listShownCards, type LogPart } from '@site/lib/log-entries.core';
import { shortenNickname } from '@site/lib/nickname.utils';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { DiceFaces } from './DiceFaces';

export interface LogSeat {
  readonly name: string;
  readonly colour: PlayerColour;
}

interface LogLineProps {
  readonly actor: LogSeat | null;
  readonly parts: readonly LogPart[];
  readonly seatOf: (seat: number) => LogSeat | null;
  readonly sentence: string;
  readonly isRefusal?: boolean;
  readonly isCompact?: boolean;
}

function renderSeatName(seat: LogSeat | null, isWhole = false) {
  if (seat === null) return null;
  return (
    <span className={clsx('inline-flex items-center gap-1', isWhole ? 'shrink-0' : 'min-w-0')}>
      <span
        className="border-piece-outline inline-block h-2.5 w-2.5 shrink-0 rounded-full border"
        style={{ backgroundColor: paintPlayerColour(seat.colour).body }}
      />
      <span className={isWhole ? undefined : 'truncate'}>{shortenNickname(seat.name)}</span>
    </span>
  );
}

function renderPart(part: LogPart, seatOf: LogLineProps['seatOf']) {
  if (part.kind === 'icon') return <GameIcon concept={part.concept} size={18} />;
  if (part.kind === 'dice')
    return <DiceFaces dice={part.dice} size={16} label={String(part.dice[0] + part.dice[1])} />;
  if (part.kind === 'swap') return <GameIcon concept="action.trade-with-bank" size={14} />;
  if (part.kind === 'seat') return renderSeatName(seatOf(part.seat));
  if (part.kind === 'gain') {
    return (
      <span
        className={clsx('inline-flex shrink-0 items-center gap-1 whitespace-nowrap', {
          'border-parchment-edge ml-1 border-l pl-2': part.seat !== null,
        })}
        data-testid="log-gain"
      >
        {part.seat === null ? null : renderSeatName(seatOf(part.seat), true)}
        {part.cards.map((gained) => (
          <span key={gained.card} className="inline-flex shrink-0 items-center gap-0.5">
            <CardFace colour={gained.card} className="h-5 w-4">
              <GameIcon concept={selectCardConcept(gained.card)} size={11} />
            </CardFace>
            <span className="text-sm">+{gained.count}</span>
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5">
      {listShownCards(part.cards).map((shown) => (
        <span key={shown.card} className="inline-flex items-center gap-0.5">
          <CardFace colour={shown.card} className="h-5 w-4">
            <GameIcon concept={`resource.${shown.card}`} size={11} />
          </CardFace>
          {shown.isSeveral ? <span className="text-sm">{shown.count}</span> : null}
        </span>
      ))}
    </span>
  );
}

// @FollowsBlueprint molecule-outcome-in-one-line
export function LogLine({
  actor,
  parts,
  seatOf,
  sentence,
  isRefusal = false,
  isCompact = false,
}: LogLineProps) {
  return (
    <span
      className={clsx(
        'flex min-w-0 items-center gap-1.5',
        isCompact ? 'flex-wrap gap-y-0.5 text-sm' : 'rounded-card px-2 py-1.5 text-base',
        { 'bg-no/15': isRefusal && !isCompact },
        { 'bg-paper-row/60': !isRefusal && !isCompact },
      )}
      title={sentence}
    >
      {actor === null ? null : renderSeatName(actor)}
      {parts.map((part, index) => (
        <span key={index} className="inline-flex items-center">
          {renderPart(part, seatOf)}
        </span>
      ))}
      {isRefusal ? (
        <span className="text-no min-w-0 flex-1 text-left text-sm leading-5 text-balance">
          {sentence}
        </span>
      ) : (
        <span className="sr-only">{sentence}</span>
      )}
    </span>
  );
}
