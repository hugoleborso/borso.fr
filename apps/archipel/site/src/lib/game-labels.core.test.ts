import { REFUSALS } from '@domain/action.types';
import { COMMODITIES, RESOURCES } from '@domain/board/board.types';
import { EVENT_DIE_FACES, IMPROVEMENT_TRACKS, PROGRESS_CARDS } from '@domain/cities/cities.types';
import { BOT_LEVELS, BOT_STYLES, MODES, PLAYER_COLOURS } from '@domain/game-settings.types';
import { DEVELOPMENT_CARDS } from '@domain/game-state.types';
import type { Purchase } from '@domain/rules/build-cost.core';
import { BUILT_PIECES, REACTIONS } from '@domain/views/live-message.types';
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import {
  selectBotLabelKey,
  selectBotStyleLabelKey,
  selectBuildLabelKey,
  selectBuiltLabelKey,
  selectCardLabelKey,
  selectCardRefusalLabelKey,
  selectColourLabelKey,
  selectCornerLabelKey,
  selectDevelopmentHelpKey,
  selectDevelopmentLabelKey,
  selectEventDieLabelKey,
  selectLogFilterLabelKey,
  selectModeLabelKey,
  selectProgressHelpKey,
  selectProgressLabelKey,
  selectReactionLabelKey,
  selectRefusalLabelKey,
  selectResourceLabelKey,
  selectSentenceLabelKey,
  selectShareOutcomeLabelKey,
  selectStackLabelKey,
  selectTakeoverLabelKey,
  selectTrackLabelKey,
} from './game-labels.core';
import type { LogSentence } from './log-entries.core';

const PURCHASES: readonly Purchase[] = ['road', 'settlement', 'city', 'development-card'];
const EXPANSION_BUILDS = ['ship', 'city-wall', 'defender'] as const;
const EXPANSION_CORNERS = ['vote-done', 'voted', 'paused'] as const;
const SENTENCES: readonly LogSentence[] = [
  'roll',
  'place-settlement',
  'place-road',
  'place-city',
  'buy-development-card',
  'play-development-card',
  'discard',
  'move-blocker',
  'move-pirate',
  'steal',
  'offer-trade',
  'answer-trade',
  'confirm-trade',
  'withdraw-trade',
  'trade-with-bank',
  'end-turn',
  'pass-build-window',
  'game-started',
  'seat-taken-over',
  'seat-resumed',
  'place-ship',
  'move-ship',
  'improve-city',
  'build-city-wall',
  'build-defender',
  'activate-defender',
  'promote-defender',
  'move-defender',
  'displace-defender',
  'chase-blocker',
  'choose-gold',
  'choose-pillaged-city',
  'relocate-defender',
  'choose-aqueduct-resource',
  'vote-done',
  'rush-rolled',
  'other',
];

function isTranslated(
  namespace: 'game' | 'lobby' | 'log' | 'cities',
  keys: readonly string[],
): boolean {
  return keys.every((key) =>
    ['fr', 'en'].every((lng) => i18next.exists(key, { ns: namespace, lng })),
  );
}

// @FollowsBlueprint test-exhaustive-domain
describe('the label keys', () => {
  it('name a sentence in both locales for every game value', () => {
    expect(isTranslated('game', RESOURCES.map(selectResourceLabelKey))).toBe(true);
    expect(isTranslated('game', PURCHASES.map(selectBuildLabelKey))).toBe(true);
    expect(
      isTranslated(
        'game',
        (['roll', 'end-turn', 'pass-build-window', 'place-settlement', 'place-road'] as const).map(
          selectCornerLabelKey,
        ),
      ),
    ).toBe(true);
    expect(isTranslated('game', DEVELOPMENT_CARDS.map(selectDevelopmentLabelKey))).toBe(true);
    expect(isTranslated('game', REACTIONS.map(selectReactionLabelKey))).toBe(true);
    expect(isTranslated('game', BOT_LEVELS.map(selectBotLabelKey))).toBe(true);
  });

  it('name a sentence in both locales for every expansion value', () => {
    expect(isTranslated('game', EXPANSION_BUILDS.map(selectBuildLabelKey))).toBe(true);
    expect(
      isTranslated('game', (['absent', 'turn-timer'] as const).map(selectTakeoverLabelKey)),
    ).toBe(true);
    expect(isTranslated('game', BUILT_PIECES.map(selectBuiltLabelKey))).toBe(true);
    expect(selectBuiltLabelKey('road')).toBe(selectBuildLabelKey('road'));
    expect(isTranslated('game', EXPANSION_CORNERS.map(selectCornerLabelKey))).toBe(true);
    expect(isTranslated('game', [...RESOURCES, ...COMMODITIES].map(selectCardLabelKey))).toBe(true);
    expect(isTranslated('game', EVENT_DIE_FACES.map(selectEventDieLabelKey))).toBe(true);
    expect(
      isTranslated('game', (['development', 'progress'] as const).map(selectStackLabelKey)),
    ).toBe(true);
    expect(isTranslated('cities', IMPROVEMENT_TRACKS.map(selectTrackLabelKey))).toBe(true);
    expect(
      isTranslated('cities', Object.values(PROGRESS_CARDS).flat().map(selectProgressLabelKey)),
    ).toBe(true);
  });

  it('name the sentence that explains a card and the one that refuses it', () => {
    expect(isTranslated('game', DEVELOPMENT_CARDS.map(selectDevelopmentHelpKey))).toBe(true);
    expect(
      isTranslated('cities', Object.values(PROGRESS_CARDS).flat().map(selectProgressHelpKey)),
    ).toBe(true);
    expect(isTranslated('game', [selectCardRefusalLabelKey('none-held')])).toBe(true);
  });

  it('name a sentence in both locales for every lobby value', () => {
    expect(isTranslated('lobby', BOT_STYLES.map(selectBotStyleLabelKey))).toBe(true);
    expect(isTranslated('lobby', PLAYER_COLOURS.map(selectColourLabelKey))).toBe(true);
    expect(isTranslated('lobby', MODES.map(selectModeLabelKey))).toBe(true);
    expect(
      isTranslated(
        'lobby',
        (['shared', 'copied', 'failed'] as const).map(selectShareOutcomeLabelKey),
      ),
    ).toBe(true);
  });

  it('name a sentence in both locales for every log value', () => {
    expect(
      isTranslated(
        'log',
        (['all', 'dice', 'trades', 'builds'] as const).map(selectLogFilterLabelKey),
      ),
    ).toBe(true);
    expect(isTranslated('log', SENTENCES.map(selectSentenceLabelKey))).toBe(true);
    expect(isTranslated('log', REFUSALS.map(selectRefusalLabelKey))).toBe(true);
  });
});
