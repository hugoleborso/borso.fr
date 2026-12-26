import type { BoardComponent, BoardContent, VersionOutcome } from '@domain/board.types';
import type { SeedPseudo, SeedTaskName } from './test-seed-fixture.core';

const NO_SLICE = { filters: [], slider: null } as const;

type Unidentified<Component> = Component extends BoardComponent ? Omit<Component, 'id'> : never;
type SeedComponent = Unidentified<BoardComponent>;

interface SeedVersion {
  readonly name: string;
  readonly components: readonly SeedComponent[];
}

interface SeedBoard {
  readonly author: SeedPseudo;
  readonly hoursAgo: number;
  readonly draft: SeedVersion;
  readonly submitted?: {
    readonly outcome: Exclude<VersionOutcome, 'replaced'> | null;
    readonly content: SeedVersion;
  };
}

interface SeedReferences {
  readonly getMemberId: (pseudo: SeedPseudo) => string;
  readonly getTaskId: (name: SeedTaskName) => string;
}

export interface SeedBoardsRequest extends SeedReferences {
  readonly proposedBefore: Date;
  readonly drawId: () => string;
}

export interface SeedBoardRow {
  readonly id: string;
  readonly authorId: string;
  readonly draft: BoardContent;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface SeedBoardVersionRow {
  readonly id: string;
  readonly boardId: string;
  readonly content: BoardContent;
  readonly submittedAt: Date;
  readonly decidedAt: Date | null;
  readonly decidedBy: string | null;
  readonly outcome: VersionOutcome | null;
}

export interface SeedBoards {
  readonly boards: readonly SeedBoardRow[];
  readonly boardVersions: readonly SeedBoardVersionRow[];
}

const MILLISECONDS_PER_HOUR = 3_600_000;
const DECIDING_ADMIN: SeedPseudo = 'Perceuse';

const MORNING_REPORT: SeedVersion = {
  name: 'Le point du matin',
  components: [
    { kind: 'text', title: '', cells: 1, text: 'Qui a vraiment bossé ?', isPoster: true },
    { kind: 'number', title: 'Points du groupe', cells: 1, measure: 'points', ...NO_SLICE },
    {
      kind: 'light',
      title: 'Objectifs',
      cells: 1,
      measure: 'goal-share',
      comparison: '>=',
      threshold: 50,
      onText: 'Mi-chemin',
      offText: 'Au boulot',
      ...NO_SLICE,
    },
    { kind: 'shares', title: '', cells: 1, by: 'task', measure: 'points', ...NO_SLICE },
    {
      kind: 'line',
      title: 'La course',
      cells: 4,
      x: 'day',
      y: 'points',
      color: 'member',
      isCumulative: true,
      filters: [],
      slider: { dimension: 'day', mode: 'until' },
    },
  ],
};

const SATURDAY_POINTS: SeedVersion = {
  name: 'Qui fait quoi le samedi',
  components: [
    {
      kind: 'bars-3d',
      title: 'Points de chacun par jour de la semaine',
      cells: 4,
      x: 'weekday',
      y: 'member',
      measure: 'points',
      ...NO_SLICE,
    },
    {
      kind: 'bubbles',
      title: '',
      cells: 2,
      by: 'member',
      x: 'active-days',
      y: 'points',
      size: 'successes',
      ...NO_SLICE,
    },
  ],
};

function composeSleepInquiry({ getMemberId, getTaskId }: SeedReferences): SeedVersion {
  const bedtimesOfPantoufle = [
    { dimension: 'member', values: [getMemberId('Pantoufle')] },
    { dimension: 'task', values: [getTaskId('bedtime')] },
  ] as const;
  return {
    name: 'Pantoufle dort-il ?',
    components: [
      { kind: 'text', title: '', cells: 1, text: 'Enquête sur un homme fatigué', isPoster: true },
      {
        kind: 'number',
        title: 'Couchers avant 23 h',
        cells: 1,
        measure: 'successes',
        filters: bedtimesOfPantoufle,
        slider: null,
      },
      {
        kind: 'bars',
        title: '',
        cells: 2,
        x: 'weekday',
        y: 'successes',
        color: null,
        isCumulative: false,
        filters: bedtimesOfPantoufle,
        slider: null,
      },
      {
        kind: 'heat',
        title: 'Les heures de chacun',
        cells: 4,
        x: 'hour',
        y: 'member',
        measure: 'successes',
        filters: [],
        slider: { dimension: 'weekday', mode: 'only' },
      },
    ],
  };
}

function composeOwnPraise({ getMemberId }: SeedReferences): SeedVersion {
  return {
    name: 'Tondeuse, le meilleur de nous tous',
    components: [
      { kind: 'text', title: '', cells: 2, text: 'Les chiffres ne mentent pas', isPoster: true },
      {
        kind: 'bars',
        title: '',
        cells: 4,
        x: 'member',
        y: 'points',
        color: null,
        isCumulative: false,
        filters: [{ dimension: 'member', values: [getMemberId('Tondeuse')] }],
        slider: null,
      },
    ],
  };
}

function listSeedBoards(references: SeedReferences): readonly SeedBoard[] {
  const sleepInquiry = composeSleepInquiry(references);
  const ownPraise = composeOwnPraise(references);
  return [
    {
      author: 'Moustache',
      hoursAgo: 30,
      draft: MORNING_REPORT,
      submitted: { outcome: 'accepted', content: MORNING_REPORT },
    },
    {
      author: 'Pantoufle',
      hoursAgo: 26,
      draft: {
        name: 'Pantoufle dort enfin',
        components: sleepInquiry.components.slice(0, -1),
      },
      submitted: { outcome: 'accepted', content: sleepInquiry },
    },
    {
      author: 'Barbecue',
      hoursAgo: 5,
      draft: SATURDAY_POINTS,
      submitted: { outcome: null, content: SATURDAY_POINTS },
    },
    {
      author: 'Tondeuse',
      hoursAgo: 12,
      draft: ownPraise,
      submitted: { outcome: 'refused', content: ownPraise },
    },
    {
      author: 'Grand Daron',
      hoursAgo: 4,
      draft: {
        name: 'Lève-tôt et couche-tard',
        components: [
          {
            kind: 'line',
            title: '',
            cells: 2,
            x: 'hour',
            y: 'successes',
            color: null,
            isCumulative: false,
            ...NO_SLICE,
          },
        ],
      },
    },
  ];
}

// @FollowsBlueprint test-fixtures-object-mother
export function planSeedBoards(request: SeedBoardsRequest): SeedBoards {
  const { proposedBefore, drawId, getMemberId } = request;
  const identify = ({ name, components }: SeedVersion): BoardContent => ({
    name,
    components: components.map((component) => ({ ...component, id: drawId() })),
  });
  const planned = listSeedBoards(request).map(({ author, hoursAgo, draft, submitted }) => {
    const id = drawId();
    const createdAt = new Date(proposedBefore.getTime() - hoursAgo * MILLISECONDS_PER_HOUR);
    const submittedAt = new Date(createdAt.getTime() + MILLISECONDS_PER_HOUR);
    const decidedAt = new Date(submittedAt.getTime() + MILLISECONDS_PER_HOUR);
    const board = {
      id,
      authorId: getMemberId(author),
      draft: identify(draft),
      createdAt,
      updatedAt: decidedAt,
    };
    if (submitted === undefined) return { board, versions: [] };
    const { outcome, content } = submitted;
    const isWaiting = outcome === null;
    const version = {
      id: drawId(),
      boardId: id,
      content: identify(content),
      submittedAt,
      decidedAt: isWaiting ? null : decidedAt,
      decidedBy: isWaiting ? null : getMemberId(DECIDING_ADMIN),
      outcome,
    };
    return { board, versions: [version] };
  });
  return {
    boards: planned.map(({ board }) => board),
    boardVersions: planned.flatMap(({ versions }) => versions),
  };
}
