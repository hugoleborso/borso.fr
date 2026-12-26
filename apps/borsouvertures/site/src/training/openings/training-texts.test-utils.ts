import english from '@/i18n/en.json';
import french from '@/i18n/fr.json';
import type { TranslationValue } from '@/i18n/i18n.utils';
import type { TextRef, TrainingCard, TrainingStep } from '@/training/training-card.types';

const CATALOGUE_BY_LANGUAGE = { en: english, fr: french } as const;
const LANGUAGES = ['en', 'fr'] as const;
const PLACEHOLDER = /\{\{(\w+)\}\}/g;

function listPrompts({ prompt }: TrainingStep): TextRef[] {
  if (prompt === null) return [];
  if (prompt.spokenKey === undefined) return [prompt];
  return [prompt, { ...prompt, key: prompt.spokenKey }];
}

function listHiddenMoves(step: TrainingStep): TextRef[] {
  if (step.kind === 'moves' || step.hiddenMoves === undefined) return [];
  return [{ kind: 'content', text: step.hiddenMoves.text }];
}

function listTexts(card: TrainingCard): TextRef[] {
  const stepTexts = card.steps.flatMap((step) => [
    ...listPrompts(step),
    ...listHiddenMoves(step),
    ...(step.kind === 'choice' ? step.choices.map(({ label }) => label) : []),
  ]);
  return card.explanation === null ? stepTexts : [...stepTexts, card.explanation];
}

function readSentence(language: (typeof LANGUAGES)[number], key: string): string {
  let value: TranslationValue | undefined = CATALOGUE_BY_LANGUAGE[language];
  for (const segment of key.split('.')) {
    value = typeof value === 'object' ? value[segment] : undefined;
  }
  return typeof value === 'string' ? value : '';
}

function listProblems(text: TextRef): string[] {
  if (text.kind === 'content') {
    return LANGUAGES.filter((language) => text.text[language] === '').map(
      (language) => `${language} text is empty`,
    );
  }
  return LANGUAGES.flatMap((language) => {
    const sentence = readSentence(language, text.key);
    if (sentence === '') return [`${language} has no ${text.key}`];
    return [...sentence.matchAll(PLACEHOLDER)]
      .map(([, name]) => String(name))
      .filter((name) => text.values?.[name] === undefined)
      .map((name) => `${language} ${text.key} misses ${name}`);
  });
}

// @FollowsBlueprint test-fixtures-object-mother
export function listUntranslatedTexts(cards: readonly TrainingCard[]): string[] {
  return [...new Set(cards.flatMap(listTexts).flatMap(listProblems))];
}
