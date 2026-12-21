import { REFUSALS } from '@domain/action.types';
import { RESOURCES } from '@domain/board/board.types';
import { BOT_LEVELS, BOT_STYLES, MODES, PLAYER_COLOURS } from '@domain/game-settings.types';
import { DEVELOPMENT_CARDS } from '@domain/game-state.types';
import type { Purchase } from '@domain/rules/build-cost.core';
import { REACTIONS } from '@domain/views/live-message.types';
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import {
  selectBotLabelKey,
  selectBotStyleLabelKey,
  selectBuildLabelKey,
  selectColourLabelKey,
  selectCornerLabelKey,
  selectDevelopmentLabelKey,
  selectLogFilterLabelKey,
  selectModeLabelKey,
  selectReactionLabelKey,
  selectRefusalLabelKey,
  selectResourceLabelKey,
  selectSentenceLabelKey,
  selectShareOutcomeLabelKey,
} from './game-labels.core';
import type { LogSentence } from './log-entries.core';

const PURCHASES: readonly Purchase[] = ['road', 'settlement', 'city', 'development-card'];
const SENTENCES: readonly LogSentence[] = [
  'roll',
  'place-settlement',
  'place-road',
  'place-city',
  'buy-development-card',
  'play-development-card',
  'discard',
  'move-blocker',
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
  'other',
];

function isTranslated(namespace: 'game' | 'lobby' | 'log', keys: readonly string[]): boolean {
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
        (
          [
            'roll',
            'end-turn',
            'pass-build-window',
            'place-settlement',
            'place-road',
            'wait',
          ] as const
        ).map(selectCornerLabelKey),
      ),
    ).toBe(true);
    expect(isTranslated('game', DEVELOPMENT_CARDS.map(selectDevelopmentLabelKey))).toBe(true);
    expect(isTranslated('game', REACTIONS.map(selectReactionLabelKey))).toBe(true);
    expect(isTranslated('game', BOT_LEVELS.map(selectBotLabelKey))).toBe(true);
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
