import { defineGate, HOLDS, NOT_JUDGED, refuseAs } from './runner.core.ts';

const MINIMUM_FRENCH_WORDS = 15;
const MINIMUM_FRENCH_SHARE = 0.04;
const HELD_DOCUMENT = /^docs\/(?:adr\/[^/]+|features\/[^/]+\/[^/]+\/(?:spec|plan)\/.+)\.md$/u;
const FRENCH_FUNCTION_WORDS = new Set(
  'le la les des du une est pour dans avec sur qui que pas cette sont aux et nous vous il elle ne'.split(
    ' ',
  ),
);
const CODE_FENCE = /^\s*(?:```|~~~)/u;
const QUOTED_LINE = /^\s*>/u;
const QUOTED_TEXTS = [/`[^`]*`/gu, /«[^»]*»/gu, /"[^"]*"/gu, /\([^)]*:\/\/[^)]*\)/gu];

function listProseWords(document: string): string[] {
  let isFenced = false;
  return document.split('\n').flatMap((line) => {
    if (CODE_FENCE.test(line)) {
      isFenced = !isFenced;
      return [];
    }
    if (isFenced || QUOTED_LINE.test(line)) return [];
    return QUOTED_TEXTS.reduce((prose, quoted) => prose.replace(quoted, ' '), line)
      .toLowerCase()
      .split(/[^a-zà-ÿ]+/u)
      .filter((word) => word !== '');
  });
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. docs\/(?:adr\/|features\/[^/]+\/[^/]+\/(?:spec|plan)\/)/u,
  subjects: ({ list }) => list(HELD_DOCUMENT).map((at) => ({ at })),
  isTouched: ({ at }, { paths }) => paths.has(at),
  judge: ({ at }, { isOnMain, read }) => {
    if (isOnMain(at)) return NOT_JUDGED;
    const words = listProseWords(read(at));
    const french = words.filter((word) => FRENCH_FUNCTION_WORDS.has(word)).length;
    if (french < MINIMUM_FRENCH_WORDS || french < words.length * MINIMUM_FRENCH_SHARE) return HOLDS;
    return refuseAs(`reads as French: ${french} French function words in ${words.length}`);
  },
  mayJudgeNone: 'a branch may write no document',
  advice:
    'Specs, plans and ADRs are written in English, whatever a prompt asks. Quote a French product string in backticks or « guillemets ». See docs/dantotsus/the-prompt-that-outranked-claude-md.md.',
});
