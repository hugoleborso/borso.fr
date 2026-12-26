import { stemmer } from '@orama/stemmers/french';
import { stopwords } from '@orama/stopwords/french';

const SIMILAR_TASKS_SHOWN_MAX = 3;
const SHARED_WORDS_RATIO_MIN = 0.5;
const ABBREVIATION_LETTERS_MIN = 6;
const TITLES_COMPARED = 2;

const WORDS_SAYING_NOTHING_ALONE = [
  'aller',
  'chez',
  'faire',
  'mettre',
  'prendre',
  'soi',
  'voir',
] as const;
const IGNORED_WORDS: ReadonlySet<string> = new Set(
  [...stopwords, ...WORDS_SAYING_NOTHING_ALONE].map(removeAccents),
);

function removeAccents(text: string): string {
  return text.normalize('NFD').replaceAll(/\p{Mark}/gu, '');
}

function listWordRoots(title: string): readonly string[] {
  const matches = title
    .normalize('NFC')
    .toLowerCase()
    .matchAll(/[\p{Letter}\p{Number}]+/gu);
  const words = Array.from(matches, ([word]) => word);
  const tellingWords = words.filter((word) => !IGNORED_WORDS.has(removeAccents(word)));
  const comparedWords = tellingWords.length === 0 ? words : tellingWords;
  return [...new Set(comparedWords.map((word) => removeAccents(stemmer(word))))];
}

function isAbbreviation(short: string, long: string): boolean {
  return short.length >= ABBREVIATION_LETTERS_MIN && long.startsWith(short);
}

function isSameWord(left: string, right: string): boolean {
  return left === right || isAbbreviation(left, right) || isAbbreviation(right, left);
}

// @FollowsBlueprint core-decision
export function selectSimilarTasks<Task extends { readonly title: string }>(
  tasks: readonly Task[],
  title: string,
): readonly Task[] {
  const typedRoots = listWordRoots(title);
  if (typedRoots.length === 0) return [];
  return tasks
    .map((task) => {
      const roots = listWordRoots(task.title);
      const sharedCount = typedRoots.filter((typed) =>
        roots.some((root) => isSameWord(typed, root)),
      ).length;
      return {
        task,
        ratio: (TITLES_COMPARED * sharedCount) / (typedRoots.length + roots.length),
        isContained: sharedCount === typedRoots.length,
      };
    })
    .filter(({ ratio, isContained }) => isContained || ratio > SHARED_WORDS_RATIO_MIN)
    .toSorted((left, right) => right.ratio - left.ratio)
    .slice(0, SIMILAR_TASKS_SHOWN_MAX)
    .map(({ task }) => task);
}
