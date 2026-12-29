import { defineGate, HOLDS, refuseAs } from './runner.core.ts';

const MEDIA = /\.(?:png|jpe?g|gif|webp|avif|webm|mp4|mov)$/iu;
const SHOWN_BY_A_PAGE = /^docs\/assets\//u;

export const gate = defineGate({
  judgedOn: 'change',
  scope: /^A docs\//u,
  subjects: ({ listChanges }) => listChanges().map((change) => ({ at: change.path, change })),
  judge: ({ change: { kind, path } }) => {
    if (kind !== 'added' || !path.startsWith('docs/')) return HOLDS;
    if (!MEDIA.test(path) || SHOWN_BY_A_PAGE.test(path)) return HOLDS;
    return refuseAs('an image or a recording is added under docs/');
  },
  advice:
    "It would stay in main's history for good, because a merge keeps every branch commit. Unstage it and publish it with scripts/pr/publish-screenshots.sh <folder> <file>... A commit that already holds it must leave the branch before the merge.",
});
