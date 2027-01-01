import type { Answer, Api, Created } from './api.fixture';

export type Edition = NonNullable<Answer<Api['editions']['current']['$get']>['edition']>;
export type Standings = Answer<Api['standings'][':editionSlug']['$get']>['standings'];
export type Ranked = Standings['ranked'][number];
type Events = Answer<Api['standings'][':editionSlug']['events']['$get']>;
type Passages = Answer<Api['editions'][':editionSlug']['passages']['$get']>;
type Punches = Answer<Api['editions'][':editionSlug']['runners'][':runnerSlug']['punches']['$get']>;

export const EDITION_SLUG = 'lepin-2027';
export const ARCHIVE_SLUG = 'lepin-2026';
export const EMPTY_SLUG = 'lepin-2025';
export const RUNNER_SLUG = 'ada-lovelace';
export const OUT_SLUG = 'bruno-mars';
export const RELAY_SLUG = 'les-marmottes';

const RUNNER_NAMES = [
  'Ada Lovelace',
  'Bruno Mars',
  'Camille Dupont',
  'Diane Kruger',
  'Elliot Roux',
  'Fanny Morel',
  'Gaspard Petit',
  'Hugo Lambert',
  'Inès Garnier',
  'Jules Faure',
  'Katia Blanc',
  'Louis Caron',
  'Manon Leroy',
  'Noé Girard',
];
const LOOP_MINUTES = 60;
const MINUTE_MS = 60_000;
const DISTANCE_METRES = 5_800;
const OUT_EVERY = 4;
const COMPLETED_LOOPS = 3;

export const RACE_DAY = '2027-09-18';
export const RACE_START = `${RACE_DAY}T06:00:00.000Z`;

const TRACK = Array.from({ length: 41 }, (_unused, index) => {
  const angle = (index / 40) * Math.PI * 2;
  return { lat: 45.5406 + 0.008 * Math.sin(angle), lng: 5.7912 + 0.012 * Math.cos(angle) };
});

export function buildEdition(status: Edition['status'], slug = EDITION_SLUG, year = 2027): Edition {
  return {
    slug,
    displayName: `Last Loop Lépin ${String(year)}`,
    startsAt: `${String(year)}-09-18T06:00:00.000Z`,
    endsAt: `${String(year)}-09-18T22:00:00.000Z`,
    sunriseAt: `${String(year)}-09-18T05:15:00.000Z`,
    sunsetAt: `${String(year)}-09-18T17:45:00.000Z`,
    intervalMinutes: LOOP_MINUTES,
    gpx: {
      distanceMeters: DISTANCE_METRES,
      elevationGainMeters: 250,
      startLatLng: TRACK[0] ?? { lat: 45.5406, lng: 5.8032 },
      trackJson: {
        points: TRACK,
        pointTimeFractions: TRACK.map((_point, index) => index / (TRACK.length - 1)),
        pointElevations: TRACK.map((_point, index) =>
          Math.round(400 + 120 * Math.sin((index / TRACK.length) * Math.PI)),
        ),
      },
    },
    status,
  };
}

export function slugOf(name: string): string {
  return name
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replaceAll(' ', '-');
}

function loopEnd(loop: number, offsetMinutes: number): string {
  const start = new Date(RACE_START).getTime();
  return new Date(start + ((loop - 1) * LOOP_MINUTES + offsetMinutes) * MINUTE_MS).toISOString();
}

export const ROSTER: Answer<Api['editions'][':editionSlug']['runners']['$get']>['runners'] =
  RUNNER_NAMES.map((displayName, index) => ({
    editionSlug: EDITION_SLUG,
    slug: slugOf(displayName),
    displayName,
    photoKey: null,
    photoUrl: null,
    bib: index + 1,
  }));

function isOut(index: number): boolean {
  return index % OUT_EVERY === 1;
}

export const RANKED: Ranked[] = ROSTER.map((runner, index) => ({
  runner,
  rank: isOut(index) ? index + 1 : 'ex-aequo',
  status: isOut(index)
    ? { kind: 'dnf', outAtLoop: 2, reason: index === 1 ? 'late' : 'manual' }
    : { kind: 'in-race', lastLoop: COMPLETED_LOOPS },
  lastLoopDurationMs: (38 + index) * MINUTE_MS,
  lastFinishedAt: loopEnd(isOut(index) ? 1 : COMPLETED_LOOPS, 38 + index),
}));

const RELAY_NAMES = ['Les Marmottes', 'Team Corniche', 'Les Lève-Tôt'];

export const RELAY_RANKED: Standings['relayRanked'] = RELAY_NAMES.map((displayName, index) => ({
  runner: {
    editionSlug: EDITION_SLUG,
    slug: slugOf(displayName),
    displayName,
    photoKey: null,
    photoUrl: null,
    bib: 1_001 + index,
  },
  rank: index + 1,
  status: { kind: 'in-race', lastLoop: COMPLETED_LOOPS },
  lastLoopDurationMs: (41 + index) * MINUTE_MS,
  lastFinishedAt: loopEnd(COMPLETED_LOOPS, 41 + index),
  currentRunnerName: 'Camille Dupont',
}));

export const STANDINGS: Standings = {
  editionSlug: EDITION_SLUG,
  computedAt: RACE_START,
  ranked: RANKED,
  relayRanked: RELAY_RANKED,
  fastestLap: [{ runnerSlug: RUNNER_SLUG, durationMs: 38 * MINUTE_MS }],
  raceEnded: false,
};

export const FINAL_STANDINGS: Standings = {
  ...STANDINGS,
  ranked: RANKED.map((entry, index) => ({
    ...entry,
    rank: index + 1,
    status:
      index === 0
        ? { kind: 'finisher', lastLoop: COMPLETED_LOOPS + 1 }
        : { kind: 'dnf', outAtLoop: 2, reason: index === 1 ? 'did-not-start' : 'late' },
  })),
  raceEnded: true,
};

export const EVENTS: Events = {
  loopFinishes: [1, 2, 3].flatMap((loop) =>
    RANKED.map((entry, index) => ({
      runnerSlug: entry.runner.slug,
      loopIndex: loop,
      finishedAt: loopEnd(loop, 38 + index),
    })),
  ),
  runnersOut: RANKED.filter((entry) => entry.status.kind === 'dnf').map((entry) => ({
    runnerSlug: entry.runner.slug,
    outAtLoop: 2,
    reason: 'late',
    decidedAt: loopEnd(3, 0),
  })),
};

export const STATIONS = [
  { id: 'ravito', name: 'Ravitaillement du port', distanceMeters: 1_900 },
  { id: 'belvedere', name: 'Belvédère', distanceMeters: 3_800 },
];

export const PASSAGES: Passages = {
  passages: RANKED.slice(0, 6).map((entry, index) => ({
    editionSlug: EDITION_SLUG,
    runnerSlug: entry.runner.slug,
    loopIndex: 4,
    stationId: 'ravito',
    passedAt: loopEnd(4, 12 + index),
    source: 'volunteer',
  })),
};

export const PUNCHES: Punches = {
  punches: Array.from({ length: 14 }, (_unused, index) => ({
    id: `punch-${String(index + 1)}`,
    editionSlug: EDITION_SLUG,
    runnerSlug: RUNNER_SLUG,
    loopIndex: index + 1,
    finishedAt: loopEnd(index + 1, 42),
    correctedAt: index === 1 ? loopEnd(3, 1) : null,
    voidedAt: null,
    source: 'admin',
    clientLat: null,
    clientLng: null,
    clientAccuracyM: null,
    distanceFromCenterM: null,
    userAgent: null,
    ranByAccountId: null,
  })),
};

export const PUNCHED_BY_ORGANISER: Created<Api['admin']['punches']['$post']> = {
  punch: {
    id: 'punch-new',
    editionSlug: EDITION_SLUG,
    runnerSlug: RUNNER_SLUG,
    loopIndex: 4,
    finishedAt: `${RACE_DAY}T09:24:30.000Z`,
    correctedAt: null,
    voidedAt: null,
    source: 'admin',
    clientLat: null,
    clientLng: null,
    clientAccuracyM: null,
    distanceFromCenterM: null,
    userAgent: null,
    ranByAccountId: null,
  },
};

export const PUNCHED_BY_RUNNER: Created<Api['self-punches']['$post']> = {
  punch: { ...PUNCHED_BY_ORGANISER.punch, source: 'self', ranByAccountId: 'account-ada' },
};

export const ARCHIVED_PUNCHES: Punches = {
  punches: PUNCHES.punches.map((punch) => ({
    ...punch,
    editionSlug: ARCHIVE_SLUG,
    finishedAt: punch.finishedAt.replace('2027', '2026'),
    correctedAt: null,
  })),
};

const PODIUM_SIZE = 5;

export const PODIUM: Answer<Api['standings'][':editionSlug']['podium']['$get']> = {
  podium: FINAL_STANDINGS.ranked.slice(0, PODIUM_SIZE),
  loopCount: 24,
  starterCount: 58,
  standingCount: 1,
};

export const ARCHIVE_LIST: Edition[] = [
  buildEdition('setup'),
  ...Array.from({ length: 12 }, (_unused, index) =>
    buildEdition('finished', `lepin-${String(2026 - index)}`, 2026 - index),
  ),
];
