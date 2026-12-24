import type { ActionRecord } from '@domain/action.types';
import { countOwnCards, selectOwnSeat } from './game-screen.core';
import type { GameCache } from './game-cache.core';
import { isTurnHandedToViewer } from './turn-pulse.core';

type MoveSound =
  | 'dice'
  | 'road'
  | 'ship'
  | 'settlement'
  | 'city'
  | 'card'
  | 'trade'
  | 'blocker'
  | 'refused';

type NoticeSound = 'cards' | 'offer' | 'turn' | 'win';

export type TableSound = MoveSound | NoticeSound;

interface Strike {
  readonly source: 'tone' | 'noise';
  readonly after: number;
  readonly frequency: number;
  readonly endFrequency: number;
  readonly level: number;
  readonly attack: number;
  readonly decay: number;
}

export interface ScheduledStrike extends Omit<Strike, 'after'> {
  readonly startsAt: number;
}

const NOISE_ATTACK = 0.002;
const TONE_ATTACK = 0.003;

const KNOCK = {
  toneDecay: 0.09,
  toneFall: 0.7,
  clickDecay: 0.03,
  clickPitch: 5,
  clickEndPitch: 3,
  clickLevel: 0.8,
} as const;
const RATTLE = {
  clickPitch: 2600,
  clickEndPitch: 1900,
  tonePitch: 820,
  toneEndPitch: 560,
  toneLevel: 0.35,
  decay: 0.03,
} as const;
const BRUSH = { fall: 0.6, attackShare: 0.3 } as const;
const CHIME = { overtone: 4, overtoneLevel: 0.2, overtoneDecay: 0.05 } as const;

interface Rattle {
  readonly after: number;
  readonly level: number;
}

interface Knock extends Rattle {
  readonly frequency: number;
}

interface Swell extends Knock {
  readonly decay: number;
}

function knock({ after, frequency, level }: Knock): Strike[] {
  return [
    {
      source: 'tone',
      after,
      frequency,
      endFrequency: frequency * KNOCK.toneFall,
      level,
      attack: TONE_ATTACK,
      decay: KNOCK.toneDecay,
    },
    {
      source: 'noise',
      after,
      frequency: frequency * KNOCK.clickPitch,
      endFrequency: frequency * KNOCK.clickEndPitch,
      level: level * KNOCK.clickLevel,
      attack: NOISE_ATTACK,
      decay: KNOCK.clickDecay,
    },
  ];
}

function rattle({ after, level }: Rattle): Strike[] {
  return [
    {
      source: 'noise',
      after,
      frequency: RATTLE.clickPitch,
      endFrequency: RATTLE.clickEndPitch,
      level,
      attack: NOISE_ATTACK,
      decay: RATTLE.decay,
    },
    {
      source: 'tone',
      after,
      frequency: RATTLE.tonePitch,
      endFrequency: RATTLE.toneEndPitch,
      level: level * RATTLE.toneLevel,
      attack: TONE_ATTACK,
      decay: RATTLE.decay,
    },
  ];
}

function brush({ after, frequency, level, decay }: Swell): Strike[] {
  return [
    {
      source: 'noise',
      after,
      frequency,
      endFrequency: frequency * BRUSH.fall,
      level,
      attack: decay * BRUSH.attackShare,
      decay,
    },
  ];
}

function chime({ after, frequency, level, decay }: Swell): Strike[] {
  const overtone = frequency * CHIME.overtone;
  return [
    {
      source: 'tone',
      after,
      frequency,
      endFrequency: frequency,
      level,
      attack: TONE_ATTACK,
      decay,
    },
    {
      source: 'tone',
      after,
      frequency: overtone,
      endFrequency: overtone,
      level: level * CHIME.overtoneLevel,
      attack: TONE_ATTACK,
      decay: CHIME.overtoneDecay,
    },
  ];
}

const STRIKES: Readonly<Record<TableSound, readonly Strike[]>> = {
  dice: [
    ...rattle({ after: 0, level: 0.28 }),
    ...rattle({ after: 0.08, level: 0.34 }),
    ...rattle({ after: 0.19, level: 0.31 }),
    ...rattle({ after: 0.27, level: 0.22 }),
    ...rattle({ after: 0.41, level: 0.27 }),
    ...rattle({ after: 0.55, level: 0.18 }),
    ...rattle({ after: 0.72, level: 0.16 }),
    ...knock({ after: 0.8, frequency: 300, level: 0.13 }),
    ...knock({ after: 0.92, frequency: 260, level: 0.15 }),
  ],
  road: knock({ after: 0, frequency: 430, level: 0.2 }),
  ship: [
    ...brush({ after: 0, frequency: 900, level: 0.3, decay: 0.3 }),
    ...knock({ after: 0.05, frequency: 240, level: 0.12 }),
  ],
  settlement: [
    ...knock({ after: 0, frequency: 300, level: 0.2 }),
    ...knock({ after: 0.1, frequency: 380, level: 0.16 }),
  ],
  city: [
    ...knock({ after: 0, frequency: 190, level: 0.24 }),
    ...knock({ after: 0.11, frequency: 240, level: 0.2 }),
    ...knock({ after: 0.22, frequency: 310, level: 0.18 }),
  ],
  card: brush({ after: 0, frequency: 3600, level: 0.32, decay: 0.12 }),
  trade: [
    ...chime({ after: 0, frequency: 1175, level: 0.11, decay: 0.16 }),
    ...chime({ after: 0.08, frequency: 1568, level: 0.1, decay: 0.22 }),
  ],
  blocker: [
    ...knock({ after: 0, frequency: 150, level: 0.26 }),
    ...brush({ after: 0, frequency: 460, level: 0.26, decay: 0.28 }),
  ],
  refused: [
    ...knock({ after: 0, frequency: 190, level: 0.18 }),
    ...knock({ after: 0.13, frequency: 160, level: 0.18 }),
  ],
  cards: [
    ...brush({ after: 0, frequency: 4800, level: 0.32, decay: 0.05 }),
    ...brush({ after: 0.08, frequency: 5200, level: 0.32, decay: 0.05 }),
    ...brush({ after: 0.16, frequency: 5600, level: 0.26, decay: 0.05 }),
  ],
  offer: [
    ...chime({ after: 0, frequency: 587, level: 0.13, decay: 0.22 }),
    ...chime({ after: 0.12, frequency: 494, level: 0.12, decay: 0.3 }),
  ],
  turn: [
    ...chime({ after: 0, frequency: 523, level: 0.13, decay: 0.25 }),
    ...chime({ after: 0.12, frequency: 784, level: 0.13, decay: 0.4 }),
  ],
  win: [
    ...chime({ after: 0, frequency: 523, level: 0.12, decay: 0.35 }),
    ...chime({ after: 0.13, frequency: 659, level: 0.12, decay: 0.35 }),
    ...chime({ after: 0.26, frequency: 784, level: 0.12, decay: 0.35 }),
    ...chime({ after: 0.39, frequency: 1047, level: 0.13, decay: 0.8 }),
  ],
};

const DICE_LEAD_SECONDS = 1;
const MOVE_LEAD_SECONDS = 0.35;

const SOUND_OF_ENTRY: Readonly<Partial<Record<ActionRecord['action']['type'], MoveSound>>> = {
  roll: 'dice',
  'rush-rolled': 'dice',
  'place-road': 'road',
  'place-ship': 'ship',
  'move-ship': 'ship',
  'place-settlement': 'settlement',
  'place-city': 'city',
  'buy-development-card': 'card',
  'play-development-card': 'card',
  'play-progress-card': 'card',
  'confirm-trade': 'trade',
  'trade-with-bank': 'trade',
  'move-blocker': 'blocker',
  'chase-blocker': 'blocker',
};

function selectMoveSound(before: GameCache, after: GameCache): MoveSound | null {
  const heardThrough = before.log.at(-1)?.revision ?? before.view.revision;
  return after.log
    .filter((record) => record.revision > heardThrough)
    .reduce<MoveSound | null>((sound, record) => SOUND_OF_ENTRY[record.action.type] ?? sound, null);
}

function hasNewOfferFor(before: GameCache, after: GameCache): boolean {
  const own = selectOwnSeat(after.view);
  return after.view.trades.some(
    (offer) =>
      offer.recipients.some((seat) => seat === own) &&
      !before.view.trades.some((known) => known.id === offer.id),
  );
}

function isWonByViewer(before: GameCache, after: GameCache): boolean {
  const own = selectOwnSeat(after.view);
  return own !== null && after.view.winner === own && before.view.winner === null;
}

function selectNotice(
  before: GameCache,
  after: GameCache,
  move: MoveSound | null,
): NoticeSound | null {
  if (isWonByViewer(before, after)) return 'win';
  if (isTurnHandedToViewer(before.view, after.view)) return 'turn';
  if (hasNewOfferFor(before, after)) return 'offer';
  const isReceiving = countOwnCards(after.view) > countOwnCards(before.view);
  return isReceiving && move !== 'trade' ? 'cards' : null;
}

// @FollowsBlueprint core-view-projection
export function listTableSounds(
  before: GameCache | undefined,
  after: GameCache | undefined,
): TableSound[] {
  if (before === undefined || after === undefined) return [];
  const move = selectMoveSound(before, after);
  const notice = selectNotice(before, after, move);
  return [move, notice].filter((sound) => sound !== null);
}

export function scheduleStrikes(
  sounds: readonly TableSound[],
  startsAt: number,
): ScheduledStrike[] {
  const lead = sounds[0] === 'dice' ? DICE_LEAD_SECONDS : MOVE_LEAD_SECONDS;
  return sounds.flatMap((sound, index) =>
    STRIKES[sound].map(({ after, ...strike }) => ({
      ...strike,
      startsAt: startsAt + index * lead + after,
    })),
  );
}
