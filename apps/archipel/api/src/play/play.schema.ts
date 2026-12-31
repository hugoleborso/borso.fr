import type {
  Action,
  ActionRecord,
  Actor,
  DevelopmentCardPlay,
  RandomOutcome,
  ServerEvent,
} from '@domain/action.types';
import { COMMODITIES, type NumberToken, RESOURCES, TERRAINS } from '@domain/board/board.types';
import { NUMBER_TOKENS } from '@domain/board/number-token-deal.core';
import {
  EVENT_DIE_FACES,
  IMPROVEMENT_TRACKS,
  PROGRESS_CARDS,
  type ProgressCardPlay,
} from '@domain/cities/cities.types';
import type { DieFace } from '@domain/dice.types';
import { BOT_LEVELS, BOT_STYLES } from '@domain/game-settings.types';
import {
  DEVELOPMENT_CARDS,
  type SeatController,
  TAKEOVER_REASONS,
  type TradeAnswer,
} from '@domain/game-state.types';
import { EVERY_DICE_PAIR } from '@domain/rules/dice.core';
import { BLOCKER_KINDS } from '@domain/sea/sea.types';
import { REACTIONS } from '@domain/views/live-message.types';
import { z } from 'zod';

const boardIdSchema = z.number().int().nonnegative();
const seatSchema = z.number().int().nonnegative();
const countSchema = z.number().int().nonnegative();
const resourceSchema = z.enum(RESOURCES);
const commoditySchema = z.enum(COMMODITIES);
const handCardSchema = z.enum([...RESOURCES, ...COMMODITIES]);
const handCountsSchema = z.partialRecord(handCardSchema, countSchema);
const resourceCountsSchema = z.partialRecord(resourceSchema, countSchema);
const trackSchema = z.enum(IMPROVEMENT_TRACKS);
const progressCardSchema = z.enum([
  ...PROGRESS_CARDS.science,
  ...PROGRESS_CARDS.trade,
  ...PROGRESS_CARDS.politics,
]);
const dieFaceSchema = z.custom<DieFace>((value) =>
  EVERY_DICE_PAIR.some(([face]) => face === value),
);
const dicePairSchema = z
  .tuple([dieFaceSchema, dieFaceSchema])
  .meta({ inAnyOrder: { 'two dice of one roll': ['0', '1'] } });
const numberTokenSchema = z.custom<NumberToken>((value) =>
  NUMBER_TOKENS.some((token) => token === value),
);

const developmentCardPlaySchema: z.ZodType<DevelopmentCardPlay> = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('knight') }),
  z.object({ kind: z.literal('road-building') }),
  z.object({
    kind: z.literal('year-of-plenty'),
    resources: z.tuple([resourceSchema, resourceSchema]),
  }),
  z.object({ kind: z.literal('monopoly'), resource: resourceSchema }),
]);

const tradeAnswerSchema: z.ZodType<TradeAnswer> = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('accept') }),
  z.object({ kind: z.literal('refuse') }),
  z.object({ kind: z.literal('counter'), give: handCountsSchema, receive: handCountsSchema }),
]);

const vertexPlaySchema = z.object({ vertex: boardIdSchema });

const progressCardPlaySchema: z.ZodType<ProgressCardPlay> = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('choose-dice'), dice: dicePairSchema }),
  z.object({
    kind: z.literal('swap-number-tokens'),
    tiles: z
      .tuple([boardIdSchema, boardIdSchema])
      .meta({ inAnyOrder: { 'two places of the board': ['0', '1'] } }),
  }),
  z.object({ kind: z.literal('cheaper-improvement'), track: trackSchema }),
  vertexPlaySchema.extend({ kind: z.literal('free-city-wall') }),
  z.object({ kind: z.literal('double-wheat') }),
  vertexPlaySchema.extend({ kind: z.literal('cheaper-city') }),
  z.object({ kind: z.literal('double-ore') }),
  z.object({ kind: z.literal('free-roads') }),
  z.object({ kind: z.literal('free-promotions'), defenders: z.array(boardIdSchema) }),
  z.object({ kind: z.literal('forced-exchange') }),
  z.object({ kind: z.literal('take-from-leader'), victim: seatSchema }),
  z.object({ kind: z.literal('place-merchant'), tile: boardIdSchema }),
  z.object({ kind: z.literal('cheap-trades'), card: handCardSchema }),
  z.object({ kind: z.literal('resource-levy'), resource: resourceSchema }),
  z.object({ kind: z.literal('commodity-levy'), commodity: commoditySchema }),
  z.object({ kind: z.literal('blocker-sweep'), tile: boardIdSchema }),
  z.object({ kind: z.literal('desert-defender'), victim: seatSchema }),
  z.object({ kind: z.literal('remove-road'), edge: boardIdSchema }),
  z.object({ kind: z.literal('displace-defender'), defender: boardIdSchema }),
  z.object({ kind: z.literal('sabotage') }),
  z.object({ kind: z.literal('spy'), victim: seatSchema }),
  z.object({ kind: z.literal('activate-all-defenders') }),
  z.object({ kind: z.literal('collect-gifts') }),
]);

const vertexActionSchema = z.object({ vertex: boardIdSchema });
const moveSchema = z.object({ from: boardIdSchema, to: boardIdSchema });
const PLACES_IN_ANY_ORDER = { inAnyOrder: { 'two places of the board': ['from', 'to'] } };

// @FollowsBlueprint schema-input-only
export const actionSchema: z.ZodType<Action> = z.discriminatedUnion('type', [
  vertexActionSchema.extend({ type: z.literal('place-settlement') }),
  z.object({ type: z.literal('place-road'), edge: boardIdSchema }),
  vertexActionSchema.extend({ type: z.literal('place-city') }),
  z.object({ type: z.literal('buy-development-card') }),
  z.object({ type: z.literal('play-development-card'), card: developmentCardPlaySchema }),
  z.object({ type: z.literal('roll') }),
  z.object({ type: z.literal('discard'), cards: handCountsSchema }),
  z.object({
    type: z.literal('move-blocker'),
    blocker: z.enum(BLOCKER_KINDS),
    tile: boardIdSchema,
  }),
  z.object({ type: z.literal('steal'), victim: seatSchema }),
  z.object({
    type: z.literal('offer-trade'),
    give: handCountsSchema,
    receive: handCountsSchema,
    recipients: z.array(seatSchema),
  }),
  z.object({ type: z.literal('answer-trade'), offer: countSchema, answer: tradeAnswerSchema }),
  z.object({ type: z.literal('confirm-trade'), offer: countSchema, partner: seatSchema }),
  z.object({ type: z.literal('withdraw-trade'), offer: countSchema }),
  z.object({
    type: z.literal('trade-with-bank'),
    give: handCountsSchema,
    receive: handCountsSchema,
  }),
  z.object({ type: z.literal('end-turn') }),
  z.object({ type: z.literal('pass-build-window') }),
  z.object({ type: z.literal('vote-done') }),
  z.object({ type: z.literal('place-ship'), edge: boardIdSchema }),
  moveSchema.extend({ type: z.literal('move-ship') }).meta(PLACES_IN_ANY_ORDER),
  z.object({ type: z.literal('choose-gold'), resources: resourceCountsSchema }),
  z.object({ type: z.literal('improve-city'), track: trackSchema }),
  vertexActionSchema.extend({ type: z.literal('build-city-wall') }),
  vertexActionSchema.extend({ type: z.literal('build-defender') }),
  vertexActionSchema.extend({ type: z.literal('activate-defender') }),
  vertexActionSchema.extend({ type: z.literal('promote-defender') }),
  moveSchema.extend({ type: z.literal('move-defender') }).meta(PLACES_IN_ANY_ORDER),
  moveSchema.extend({ type: z.literal('displace-defender') }).meta(PLACES_IN_ANY_ORDER),
  z.object({ type: z.literal('chase-blocker'), defender: boardIdSchema }),
  z.object({ type: z.literal('play-progress-card'), card: progressCardPlaySchema }),
  z.object({ type: z.literal('discard-progress-card'), card: progressCardSchema.nullable() }),
  z.object({ type: z.literal('choose-aqueduct-resource'), resource: resourceSchema }),
  vertexActionSchema.extend({ type: z.literal('choose-pillaged-city') }),
  z.object({ type: z.literal('relocate-defender'), to: boardIdSchema.nullable() }),
  z.object({ type: z.literal('choose-progress-reward'), track: trackSchema }),
  z.object({ type: z.literal('give-commodity'), commodity: commoditySchema.nullable() }),
  z.object({ type: z.literal('give-cards'), cards: handCountsSchema }),
  z.object({ type: z.literal('take-cards'), cards: handCountsSchema }),
  z.object({ type: z.literal('take-progress-card'), card: progressCardSchema.nullable() }),
  vertexActionSchema.extend({ type: z.literal('remove-defender') }),
  vertexActionSchema.extend({ type: z.literal('place-deserted-defender') }),
]);

const seatControllerSchema: z.ZodType<SeatController> = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('human') }),
  z.object({
    kind: z.literal('bot'),
    profile: z.object({ level: z.enum(BOT_LEVELS), style: z.enum(BOT_STYLES) }),
  }),
  z.object({
    kind: z.literal('taken-over'),
    reason: z.enum(TAKEOVER_REASONS),
    since: z.string(),
  }),
]);

const serverEventSchema: z.ZodType<ServerEvent> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('game-started'), roster: z.array(seatControllerSchema) }),
  z.object({
    type: z.literal('seat-taken-over'),
    seat: seatSchema,
    reason: z.enum(TAKEOVER_REASONS),
  }),
  z.object({ type: z.literal('seat-resumed'), seat: seatSchema }),
  z.object({ type: z.literal('build-window-closed'), seat: seatSchema }),
  z.object({ type: z.literal('offer-expired'), offer: countSchema }),
  z.object({ type: z.literal('rush-rolled'), interval: countSchema }),
]);

export const actorSchema: z.ZodType<Actor> = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('seat'), seat: seatSchema }),
  z.object({ kind: z.literal('bot'), seat: seatSchema }),
  z.object({ kind: z.literal('clock') }),
]);

export const outcomeSchema: z.ZodType<RandomOutcome> = z.object({
  firstSeat: seatSchema.optional(),
  dice: dicePairSchema.optional(),
  eventDie: z.enum(EVENT_DIE_FACES).optional(),
  developmentCard: z.enum(DEVELOPMENT_CARDS).optional(),
  progressCards: z.array(z.object({ seat: seatSchema, card: progressCardSchema })).optional(),
  stolenCards: z.array(z.object({ victim: seatSchema, card: handCardSchema })).optional(),
  revealedTiles: z
    .array(
      z.object({
        tile: boardIdSchema,
        terrain: z.enum(TERRAINS),
        numberToken: numberTokenSchema.nullable(),
      }),
    )
    .optional(),
});

export const recordEntrySchema: z.ZodType<Action | ServerEvent> = z.union([
  actionSchema,
  serverEventSchema,
]);

export const recordSchema: z.ZodType<ActionRecord> = z
  .object({
    revision: z.number().int().positive(),
    actor: actorSchema,
    action: recordEntrySchema,
    outcome: outcomeSchema.nullable(),
    at: z.string(),
    revisionSeen: z.number().int().nonnegative(),
  })
  .meta({ inAnyOrder: { 'two seats of one table': ['actor.seat', 'action.seat'] } });

export const playActionSchema = z.object({
  action: actionSchema,
  revisionSeen: z.number().int().nonnegative(),
});

export const advanceSchema = z.object({ revisionSeen: z.number().int().nonnegative() });

export const reactionSchema = z.object({
  reaction: z.enum(REACTIONS),
  target: seatSchema.nullable(),
});

export { joinCodeParamSchema } from '../games/games.schema';
