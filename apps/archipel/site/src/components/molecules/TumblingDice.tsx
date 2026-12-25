import type { DicePair } from '@domain/dice.types';
import { DIE_FACES } from '@domain/rules/dice.core';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { clsx } from 'clsx';

const FACE_ICON_SIZE = 80;

const CUBE_FACE_CLASSES = [
  'transform-[translateZ(2.5rem)]',
  'transform-[rotateY(180deg)_translateZ(2.5rem)]',
  'transform-[rotateY(90deg)_translateZ(2.5rem)]',
  'transform-[rotateY(-90deg)_translateZ(2.5rem)]',
  'transform-[rotateX(90deg)_translateZ(2.5rem)]',
  'transform-[rotateX(-90deg)_translateZ(2.5rem)]',
] as const;

interface TumblingDiceProps {
  readonly dice: DicePair;
  readonly eventFace: IconConcept | null;
  readonly onRest: () => void;
}

interface CubeProps {
  readonly faces: readonly IconConcept[];
  readonly tumble: string;
  readonly isEvent: boolean;
}

const EVENT_FACES = [
  'marker.barbarians',
  'track.science',
  'track.trade',
  'track.politics',
  'marker.barbarians',
  'marker.barbarians',
] as const satisfies readonly IconConcept[];

function putInFront(front: IconConcept, faces: readonly IconConcept[]): IconConcept[] {
  return [front, ...faces.filter((face) => face !== front)];
}

function Cube({ faces, tumble, isEvent }: CubeProps) {
  return (
    <span className="relative block h-20 w-20 transform-3d">
      <span className="animate-die-shadow bg-ink/40 absolute inset-x-1 -bottom-3 h-6 rounded-full blur-sm" />
      <span className={clsx('absolute inset-0 block transform-3d', tumble)}>
        {CUBE_FACE_CLASSES.map((placement, index) => {
          const face = faces[index % faces.length];
          return face === undefined ? null : (
            <span
              key={placement}
              className={clsx(
                'absolute inset-0 flex items-center justify-center rounded-lg text-white backface-hidden',
                placement,
                isEvent ? 'bg-no' : 'bg-ink',
              )}
            >
              <GameIcon concept={face} size={FACE_ICON_SIZE} />
            </span>
          );
        })}
      </span>
    </span>
  );
}

// @FollowsBlueprint molecule-presentational
export function TumblingDice({ dice, eventFace, onRest }: TumblingDiceProps) {
  const [first, second] = dice;
  const numbered = DIE_FACES.map((value): IconConcept => `die.${value}`);
  return (
    <div
      className={clsx(
        'animate-dice-rest pointer-events-none absolute inset-0 z-10 flex items-center justify-center @container-size motion-reduce:hidden',
        '[--dice-rest-scale:0.375] [--dice-rest-top:1.6875rem] lg:[--dice-rest-top:2.375rem]',
        eventFace === null
          ? '[--dice-rest-right:2.75rem] lg:[--dice-rest-right:4.125rem] lg:[--dice-rest-scale:0.52]'
          : '[--dice-rest-right:3.8125rem] lg:[--dice-rest-right:5.875rem] lg:[--dice-rest-scale:0.49]',
      )}
      aria-hidden="true"
      data-tumbling-dice
      onAnimationEnd={(event) => {
        if (event.target !== event.currentTarget) return;
        onRest();
      }}
    >
      <div
        className={clsx(
          'flex gap-4 perspective-distant lg:scale-125',
          '[--throw-up:clamp(0rem,50cqh_-_5.8rem,8rem)] lg:[--throw-up:clamp(0rem,40cqh_-_5.8rem,8rem)]',
          eventFace === null
            ? '[--throw-across:clamp(0rem,50cqw_-_8.8rem,9rem)] lg:[--throw-across:clamp(0rem,40cqw_-_8.8rem,9rem)]'
            : '[--throw-across:clamp(0rem,50cqw_-_11.8rem,9rem)] lg:[--throw-across:clamp(0rem,40cqw_-_11.8rem,9rem)]',
        )}
      >
        <Cube
          faces={putInFront(`die.${first}`, numbered)}
          tumble="animate-die-tumble"
          isEvent={false}
        />
        <Cube
          faces={putInFront(`die.${second}`, numbered)}
          tumble="animate-die-tumble-late"
          isEvent={false}
        />
        {eventFace === null ? null : (
          <Cube faces={putInFront(eventFace, EVENT_FACES)} tumble="animate-die-tumble" isEvent />
        )}
      </div>
    </div>
  );
}
