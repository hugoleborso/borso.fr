import { createInstance } from 'i18next';
import { describe, expect, it } from 'vitest';
import english from '@/i18n/en.json';
import french from '@/i18n/fr.json';
import { MOOD_BY_ADVICE, WORDINGS_BY_ADVICE } from './coach-wording.core';

const VALUES = {
  count: 3,
  days: 6,
  figure: 4,
  total: 50,
  gap: 120,
  opening: 'Sicilian',
  points: 110,
  skill: 'endgames',
};

async function buildTranslator(language: 'en' | 'fr') {
  const instance = createInstance();
  await instance.init({
    lng: language,
    resources: { en: { translation: english }, fr: { translation: french } },
    interpolation: { escapeValue: false },
  });
  return instance;
}

// @FollowsBlueprint test-exhaustive-domain
describe('WORDINGS_BY_ADVICE', () => {
  it.each(['en', 'fr'] as const)('says every wording in %s with nothing left open', async (lng) => {
    const translator = await buildTranslator(lng);
    const keys = Object.values(WORDINGS_BY_ADVICE).flat();
    const sentences = keys.map((key) => translator.t(key, VALUES));
    expect(new Set(sentences).size).toBe(keys.length);
    expect(sentences.filter((text) => /\{\{|\$t|^coach\./.test(text))).toEqual([]);
  });

  it('names the skill inside the sentence', async () => {
    const translator = await buildTranslator('fr');
    expect(translator.t('coach.advice.weak-skill.second', VALUES)).toBe(
      "Je mettrais dix minutes sur les finales. C'est là que se cachent les points faciles.",
    );
  });

  it('keeps at least two wordings and one mood for each advice', () => {
    const counts = Object.values(WORDINGS_BY_ADVICE).map((wordings) => wordings.length);
    expect(Math.min(...counts)).toBe(2);
    expect(MOOD_BY_ADVICE).toEqual({
      'flame-at-risk': 'worried',
      'blunders-waiting': 'fired-up',
      'goal-reached': 'proud',
      'training-ahead': 'calm',
      'games-ahead': 'fired-up',
      'both-high': 'proud',
      'gap-closed': 'proud',
      'timeouts-in-good-positions': 'worried',
      'many-timeouts': 'worried',
      'hasty-blunders': 'calm',
      'slow-start': 'calm',
      'weak-skill': 'fired-up',
      welcome: 'happy',
      comeback: 'sleepy',
      greeting: 'happy',
    });
  });
});
