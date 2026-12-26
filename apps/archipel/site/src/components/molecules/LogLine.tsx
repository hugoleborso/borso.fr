import { clsx } from 'clsx';
import type { PlayerColour } from '@domain/game-settings.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { RobotFace } from '@site/components/atoms/RobotFace';
import { selectCardConcept } from '@site/lib/game-hand.core';
import type { LogPart } from '@site/lib/log-entries.core';
import { shortenNickname } from '@site/lib/nickname.utils';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { ConceptIcon } from './ConceptIcon';
import { DiceFaces } from './DiceFaces';
import { MiniCards } from './MiniCards';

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

type NamePlace = 'log' | 'bar' | 'bar-gain';

const SEAT_CLASS_BY_PLACE: Readonly<Record<NamePlace, string>> = {
  log: 'min-w-0',
  bar: 'min-w-0',
  'bar-gain': 'shrink-0',
};

const NAME_CLASS_BY_PLACE: Readonly<Record<NamePlace, string>> = {
  log: 'wrap-anywhere',
  bar: 'truncate',
  'bar-gain': 'sr-only',
};

const NAME_WRITER_BY_PLACE: Readonly<Record<NamePlace, (name: string) => string>> = {
  log: (name) => name,
  bar: shortenNickname,
  'bar-gain': shortenNickname,
};

function renderSeatName(seat: LogSeat | null, place: NamePlace) {
  if (seat === null) return null;
  return (
    <span className={clsx('inline-flex items-center gap-1', SEAT_CLASS_BY_PLACE[place])}>
      <span
        className="border-ink-on-panel/20 inline-block size-3 shrink-0 rounded-full border"
        style={{ backgroundColor: paintPlayerColour(seat.colour).body }}
      />
      <span className={NAME_CLASS_BY_PLACE[place]}>{NAME_WRITER_BY_PLACE[place](seat.name)}</span>
    </span>
  );
}

function renderPart(
  part: LogPart,
  actor: LogSeat | null,
  seatOf: LogLineProps['seatOf'],
  isCompact: boolean,
) {
  if (part.kind === 'icon')
    return <ConceptIcon concept={part.concept} colour={actor?.colour ?? null} size={18} />;
  if (part.kind === 'dice')
    return <DiceFaces dice={part.dice} size={16} label={String(part.dice[0] + part.dice[1])} />;
  if (part.kind === 'robot')
    return <RobotFace colour={seatOf(part.seat)?.colour ?? null} size={20} />;
  if (part.kind === 'swap') return <GameIcon concept="action.trade-with-bank" size={14} />;
  if (part.kind === 'seat') return renderSeatName(seatOf(part.seat), isCompact ? 'bar' : 'log');
  if (part.kind === 'gain') {
    return (
      <span
        className={clsx(
          'inline-flex items-center gap-1',
          isCompact ? 'shrink-0 whitespace-nowrap' : 'min-w-0 flex-wrap',
          part.seat !== null && (isCompact ? 'pl-1' : 'pl-3'),
        )}
        data-testid="log-gain"
      >
        {part.seat === null
          ? null
          : renderSeatName(seatOf(part.seat), isCompact ? 'bar-gain' : 'log')}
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
  return <MiniCards cards={part.cards} />;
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
        'flex min-w-0 flex-wrap items-center gap-y-0.5',
        isCompact
          ? 'max-h-10.5 gap-x-1 overflow-hidden text-sm'
          : 'gap-x-1.5 rounded-card px-2 py-1.5 text-base',
        { 'bg-no/15': isRefusal && !isCompact },
        { 'bg-pale': !isRefusal && !isCompact },
      )}
      title={sentence}
    >
      {actor === null ? null : renderSeatName(actor, isCompact ? 'bar' : 'log')}
      {parts.map((part, index) => (
        <span key={index} className="inline-flex min-w-0 items-center">
          {renderPart(part, actor, seatOf, isCompact)}
        </span>
      ))}
      {isRefusal ? (
        <span
          className={clsx(
            'text-no flex-1 text-left text-sm leading-5 text-balance',
            isCompact ? 'min-w-0' : 'min-w-1/2',
          )}
        >
          {sentence}
        </span>
      ) : (
        <span className="sr-only">{sentence}</span>
      )}
    </span>
  );
}
