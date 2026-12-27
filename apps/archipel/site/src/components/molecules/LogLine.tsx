import { GameIcon } from '@site/components/atoms/GameIcon';
import { RobotFace } from '@site/components/atoms/RobotFace';
import { listShownCards, type LogPart } from '@site/lib/log-entries.core';
import { fitLine, isLineCrowded, type LineFit, type LogSeat } from '@site/lib/log-line.core';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';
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
const ICON_CLASS = 'size-[min(1em,20px)] shrink-0';
const FACE_CLASS = '*:first:size-[min(1em,20px)]! [&>span>svg]:size-2/3';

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
        FACE_CLASS,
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
        className={clsx('text-ink-soft', ICON_CLASS)}
      />
    );
  }
  if (part.kind === 'dice') {
    return (
      <span
        role="img"
        aria-label={String(part.dice[0] + part.dice[1])}
        className="font-display text-[min(1em,1.1875rem)] leading-none whitespace-nowrap"
        data-dice={part.dice.join('-')}
      >
        {part.dice.join(' + ')}
      </span>
    );
  }
  if (part.kind === 'robot') {
    return (
      <RobotFace
        colour={seatOf(part.seat)?.colour ?? null}
        size={ICON_SIZE}
        className={ICON_CLASS}
      />
    );
  }
  if (part.kind === 'swap') {
    return (
      <GameIcon
        concept="ui.next"
        size={ARROW_SIZE}
        className="text-ink-soft size-[min(0.9em,18px)] shrink-0"
      />
    );
  }
  if (part.kind === 'seat') {
    return <OtherSeat seat={seatOf(part.seat)} isNamed isInOneLine={isCompact} />;
  }
  if (part.kind === 'gain') {
    return (
      <span
        className={clsx(
          'inline-flex items-center gap-[min(0.2em,4px)]',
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
      className={
        isCompact
          ? 'contents *:not-first:-ml-[min(0.1em,2px)]'
          : 'inline-flex flex-wrap items-center gap-1'
      }
      data-testid="log-cards"
    >
      <LogCards cards={listShownCards(part.cards)} isSmall={isSmall} />
    </span>
  );
}

function FittedParts({
  fit: { card, room, isOverfull },
  isNamed,
  children,
}: {
  readonly fit: LineFit;
  readonly isNamed: boolean;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={clsx('@container min-w-0', { 'ml-auto': isNamed })}
      style={{ flexBasis: room }}
    >
      <span
        className={clsx(
          'flex flex-wrap items-center gap-y-0.5',
          isOverfull ? 'gap-x-[0.15em]' : 'gap-x-[min(0.3em,6px)]',
          { 'justify-end': isNamed },
        )}
        style={{ fontSize: card }}
      >
        {children}
      </span>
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
  const fit = isCompact && !isRefusal && !isBetweenSeats ? fitLine(parts) : null;
  const shownParts = (
    <>
      {(fit?.parts ?? parts).map((part, index) => (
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
    </>
  );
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
      {fit === null ? (
        <span
          className={clsx(
            isSmall ? 'text-[1.25rem]' : 'text-[1.625rem]',
            isBetweenSeats
              ? 'contents'
              : [
                  'flex min-w-0 items-center gap-x-1.5 gap-y-0.5',
                  isRefusal ? 'min-w-1/2 flex-1' : 'flex-wrap',
                  { 'ml-auto justify-end': isNamed && !isRefusal },
                ],
          )}
        >
          {shownParts}
        </span>
      ) : (
        <FittedParts fit={fit} isNamed={isNamed}>
          {shownParts}
        </FittedParts>
      )}
    </span>
  );
}
