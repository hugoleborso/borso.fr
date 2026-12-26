import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInstance } from 'i18next';
import { describe, expect, it } from 'vitest';
import english from '@/i18n/en.json';
import french from '@/i18n/fr.json';
import trainedOpenings from '@/openings/openings.json';
import untrainedOpenings from '@/openings/untrained-openings.json';
import { buildTextMeasure } from '@/styles/font-width.test-utils';
import { MOOD_BY_ADVICE, WORDINGS_BY_ADVICE } from './coach-wording.core';

const VALUES = {
  count: 3,
  figure: 4,
  total: 50,
  gap: 120,
  opening: 'Sicilian',
  points: 110,
  skill: 'endgames',
};

const LONGEST_VALUES = { count: 888, figure: 50, total: 50, gap: 1888, points: 8888 };
const LINES_IN_THE_BUBBLE = 2;
const PIXELS_PER_STEP = 4;
const BUBBLE_TEXT_PIXELS = 16;

const OPENING_NAMES = [...trainedOpenings, ...untrainedOpenings].map((opening) => opening.name);

const HERE = dirname(fileURLToPath(import.meta.url));

const measureText = buildTextMeasure(
  resolve(HERE, '../styles/fonts/alegreya-sans-700.woff2'),
  BUBBLE_TEXT_PIXELS,
);

function readBubbleTextWidth(): number {
  const scene = readFileSync(resolve(HERE, '../components/molecules/CoachScene.tsx'), 'utf8');
  const [, width, padding] = / mr-4 w-(\d+) px-(\d+) /.exec(scene) ?? [];
  return PIXELS_PER_STEP * (Number(width) - 2 * Number(padding));
}

function countLines(sentence: string, width: number): number {
  let lines = 1;
  let line = '';
  for (const word of sentence.split(' ')) {
    const longer = line === '' ? word : `${line} ${word}`;
    const isFull = measureText(longer) > width;
    if (isFull) lines += 1;
    line = isFull ? word : longer;
  }
  return lines;
}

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

  it.each([
    ['en', english],
    ['fr', french],
  ] as const)(
    'says every wording in %s in two lines of the bubble, with the longest values',
    async (lng, catalogue) => {
      const translator = await buildTranslator(lng);
      const width = readBubbleTextWidth();
      const values = [
        { ...LONGEST_VALUES, count: 1 },
        ...Object.keys(catalogue.coach.skill).map((skill) => ({ ...LONGEST_VALUES, skill })),
        ...OPENING_NAMES.map((opening) => ({ ...LONGEST_VALUES, opening })),
      ].map((value) => ({ skill: 'openings', opening: 'Sicilian Defense', ...value }));
      const sentences = Object.values(WORDINGS_BY_ADVICE)
        .flat()
        .flatMap((key) => values.map((value) => translator.t(key, value)));
      expect(width).toBeGreaterThan(0);
      expect(
        [...new Set(sentences)].filter(
          (sentence) => countLines(sentence, width) > LINES_IN_THE_BUBBLE,
        ),
      ).toEqual([]);
    },
  );

  it('names an opening without its variation', () => {
    expect(OPENING_NAMES.filter((name) => /[:,]/.test(name))).toEqual([]);
  });

  it('names the skill inside the sentence', async () => {
    const translator = await buildTranslator('fr');
    expect(translator.t('coach.advice.weak-skill.second', VALUES)).toBe(
      'Dix minutes sur les finales. Points faciles !',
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
