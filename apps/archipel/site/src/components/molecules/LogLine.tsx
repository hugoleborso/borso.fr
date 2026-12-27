import { GameIcon } from '@site/components/atoms/GameIcon';
import { RobotFace } from '@site/components/atoms/RobotFace';
import { listShownCards, type LogPart } from '@site/lib/log-entries.core';
import { isLineCrowded, type LogSeat } from '@site/lib/log-line.core';
import { clsx } from 'clsx';
import { ConceptIcon } from './ConceptIcon';
import { LogCards } from './LogCards';
import { SeatFace } from './SeatFace';

interface LogLineProps {
  readonly actor: LogSeat | null;
  readonly parts: readonly LogPart[];
  readonly seatOf: (seat: number) => LogSeat | null;
  readonly sentence: string;
  readonly isRefusal?: boolean;
  readonly isCompact?: boolean;
}

interface PartProps {
  readonly part: LogPart;
  readonly actor: LogSeat | null;
  readonly seatOf: LogLineProps['seatOf'];
  readonly isCompact: boolean;
  readonly isSmall: boolean;
}

const FACE_SIZE = 24;
const OTHER_FACE_SIZE = 20;
const ICON_SIZE = 20;
const ARROW_SIZE = 18;

function OtherSeat({
  seat,
  isNamed,
  isInOneLine,
}: {
  readonly seat: LogSeat | null;
  readonly isNamed: boolean;
  readonly isInOneLine: boolean;
}) {
  if (seat === null) return null;
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1',
        isNamed && isInOneLine ? 'min-w-18' : 'min-w-0',
      )}
    >
      <SeatFace colour={seat.colour} isBot={seat.isBot} size={OTHER_FACE_SIZE} withBust />
      <span
        className={
          isNamed ? clsx('truncate text-sm font-semibold', { 'max-w-28': !isInOneLine }) : 'sr-only'
        }
      >
        {seat.name}
      </span>
    </span>
  );
}

function LinePart({ part, actor, seatOf, isCompact, isSmall }: PartProps) {
  if (part.kind === 'icon') {
    return (
      <ConceptIcon
        concept={part.concept}
        colour={actor?.colour ?? null}
        size={ICON_SIZE}
        className="text-ink-soft shrink-0"
      />
    );
  }
  if (part.kind === 'dice') {
    return (
      <span
        role="img"
        aria-label={String(part.dice[0] + part.dice[1])}
        className="font-display text-[1.1875rem] leading-5 whitespace-nowrap"
        data-dice={part.dice.join('-')}
      >
        {part.dice.join(' + ')}
      </span>
    );
  }
  if (part.kind === 'robot') {
    return <RobotFace colour={seatOf(part.seat)?.colour ?? null} size={ICON_SIZE} />;
  }
  if (part.kind === 'swap') {
    return <GameIcon concept="ui.next" size={ARROW_SIZE} className="text-ink-soft" />;
  }
  if (part.kind === 'seat') {
    return <OtherSeat seat={seatOf(part.seat)} isNamed isInOneLine={isCompact} />;
  }
  if (part.kind === 'gain') {
    return (
      <span
        className={clsx(
          'inline-flex items-center gap-1',
          isCompact ? 'shrink-0 whitespace-nowrap' : 'min-w-0 flex-wrap justify-end',
        )}
        data-testid="log-gain"
      >
        {part.seat === null ? null : (
          <OtherSeat seat={seatOf(part.seat)} isNamed={!isCompact} isInOneLine={isCompact} />
        )}
        <LogCards cards={part.cards} isSmall={isSmall} />
      </span>
    );
  }
  return (
    <span
      className={clsx('inline-flex items-center gap-1', isCompact ? 'shrink-0' : 'flex-wrap')}
      data-testid="log-cards"
    >
      <LogCards cards={listShownCards(part.cards)} isSmall={isSmall} />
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
  const isNamed = actor !== null && !(isRefusal && isCompact);
  const isSmall = isLineCrowded(parts);
  const isBetweenSeats = isCompact && parts.some((part) => part.kind === 'seat');
  return (
    <span
      className={clsx(
        'flex min-w-0 items-center text-left',
        isCompact
          ? 'flex-1 gap-2'
          : 'min-h-10 flex-wrap gap-x-2.5 gap-y-1 rounded-[12px] px-2.5 py-1',
        !isCompact && (isRefusal ? 'bg-no/15' : 'bg-pale'),
      )}
      title={sentence}
    >
      {isNamed ? (
        <>
          <SeatFace colour={actor.colour} isBot={actor.isBot} size={FACE_SIZE} withBust />
          <span
            className={clsx('truncate text-base font-semibold', {
              'min-w-12': isCompact,
              'shrink-999': isCompact && !isBetweenSeats,
              'grow basis-auto': isBetweenSeats,
              'max-w-4/5': !isCompact,
            })}
            data-log-name
          >
            {actor.name}
          </span>
        </>
      ) : null}
      <span
        className={
          isBetweenSeats
            ? 'contents'
            : clsx(
                'flex min-w-0 items-center gap-x-1.5 gap-y-0.5',
                isRefusal ? 'min-w-1/2 flex-1' : 'flex-wrap',
                { 'ml-auto justify-end': isNamed && !isRefusal },
              )
        }
      >
        {parts.map((part, index) => (
          <LinePart
            key={index}
            part={part}
            actor={actor}
            seatOf={seatOf}
            isCompact={isCompact}
            isSmall={isSmall}
          />
        ))}
        {isRefusal ? (
          <span className="text-no min-w-0 flex-1 text-sm leading-5 text-balance">{sentence}</span>
        ) : (
          <span className="sr-only">{sentence}</span>
        )}
      </span>
    </span>
  );
}
