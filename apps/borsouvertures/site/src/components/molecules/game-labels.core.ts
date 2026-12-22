import type { BlunderCost } from '@/games/blunder-cards.core';
import type { ImportAction, ImportMessage } from '@/games/game-import-view.core';
import type { AnalysisOfferKind, GameReviewKind, TimeClassFilter } from '@/games/game-list.core';
import type { BlunderStanding, GamePageState } from '@/games/game-page.core';
import type { GameOutcome, GameSite, TimeClass } from '@/games/played-game.types';

export const SITE_KEY_BY_SITE = {
  chesscom: 'games.site.chesscom',
  lichess: 'games.site.lichess',
} as const satisfies Record<GameSite, string>;

export const CADENCE_KEY_BY_TIME_CLASS = {
  rapid: 'games.cadence.rapid',
  blitz: 'games.cadence.blitz',
  bullet: 'games.cadence.bullet',
  daily: 'games.cadence.daily',
} as const satisfies Record<TimeClass, string>;

export const FILTER_KEY_BY_TIME_CLASS = {
  all: 'games.time-class.all',
  rapid: 'games.time-class.rapid',
  blitz: 'games.time-class.blitz',
  bullet: 'games.time-class.bullet',
  daily: 'games.time-class.daily',
} as const satisfies Record<TimeClassFilter, string>;

export const OUTCOME_KEY_BY_OUTCOME = {
  won: 'games.outcome.won',
  lost: 'games.outcome.lost',
  drawn: 'games.outcome.drawn',
} as const satisfies Record<GameOutcome, string>;

export const REVIEW_KEY_BY_KIND = {
  'not-analysed': 'games.row.review.not-analysed',
  'nothing-to-replay': 'games.row.review.nothing-to-replay',
  'to-replay': 'games.row.review.to-replay',
  replayed: 'games.row.review.replayed',
} as const satisfies Record<GameReviewKind, string>;

export const IMPORT_ACTION_KEY_BY_ACTION = {
  import: 'games.import.action.import',
  resume: 'games.import.action.resume',
  refresh: 'games.import.action.refresh',
  stop: 'games.import.action.stop',
} as const satisfies Record<ImportAction, string>;

export const IMPORT_MESSAGE_KEY_BY_MESSAGE = {
  none: null,
  start: 'games.import.running.start',
  months: 'games.import.running.months',
  pages: 'games.import.running.pages',
  imported: 'games.import.outcome.imported',
  nothing: 'games.import.outcome.nothing',
  stopped: 'games.import.outcome.stopped',
  'unknown-player': 'games.import.outcome.unknown-player',
  refused: 'games.import.outcome.refused',
  offline: 'games.import.outcome.offline',
  unreadable: 'games.import.outcome.unreadable',
} as const satisfies Record<ImportMessage, string | null>;

export const OFFER_KEY_BY_KIND = {
  first: 'games.analysis.offer.first',
  more: 'games.analysis.offer.more',
} as const satisfies Record<Exclude<AnalysisOfferKind, 'all-analysed'>, string>;

export const PAGE_STATE_KEY_BY_STATE = {
  'not-analysed': 'games.page.state.not-analysed',
  'next-in-line': 'games.page.state.next-in-line',
  running: 'games.page.state.running',
  failed: 'games.page.state.failed',
  'nothing-to-replay': 'games.page.state.nothing-to-replay',
  'to-replay': 'games.page.arrows',
} as const satisfies Record<GamePageState, string>;

export const COST_KEY_BY_COST = {
  'win-to-smaller-win': 'games.page.cost.win-to-smaller-win',
  'win-to-even': 'games.page.cost.win-to-even',
  'win-to-loss': 'games.page.cost.win-to-loss',
  'even-to-worse': 'games.page.cost.even-to-worse',
  'even-to-loss': 'games.page.cost.even-to-loss',
  'worse-to-loss': 'games.page.cost.worse-to-loss',
} as const satisfies Record<BlunderCost, string>;

// @FollowsBlueprint core-label-key
export const STANDING_KEY_BY_STANDING = {
  'to-replay': 'games.page.standing.to-replay',
  replayed: 'games.page.standing.replayed',
  hurried: 'games.page.standing.hurried',
} as const satisfies Record<BlunderStanding, string>;
