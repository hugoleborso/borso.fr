import { declareUnreadable, defineGate, HOLDS, NOT_JUDGED, refuseAs } from './runner.core.ts';

const MEDIA = /\.(?:png|jpe?g|gif|webp|avif|webm|mp4|mov)$/iu;
const TEXT = /\.(?:css|csv|html|js|json|jsonl|jsx|md|mmd|py|sh|sql|svg|ts|tsv|tsx|txt|ya?ml)$/iu;
const SHOWN_BY_A_PAGE = /^docs\/assets\//u;

export const gate = defineGate({
  judgedOn: 'change',
  scope: /^A docs\//u,
  subjects: ({ listChanges }) => listChanges().map((change) => ({ at: change.path, change })),
  judge: ({ change: { kind, path } }) => {
    if (kind !== 'added' || !path.startsWith('docs/')) return NOT_JUDGED;
    if (TEXT.test(path) || SHOWN_BY_A_PAGE.test(path)) return HOLDS;
    if (MEDIA.test(path)) return refuseAs('an image or a recording is added under docs/');
    return declareUnreadable(
      'no one said whether this format is text or media. Name it in this gate',
    );
  },
  mayJudgeNone: 'a change may add nothing under docs/',
  advice:
    "It would stay in main's history for good, because a merge keeps every branch commit. Unstage it and publish it with scripts/pr/publish-screenshots.sh <folder> <file>... A commit that already holds it must leave the branch before the merge.",
});
