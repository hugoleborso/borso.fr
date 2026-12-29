import { declareUnreadable, defineGate, HOLDS, NOT_JUDGED, refuseAs } from './runner.core.ts';

const DATED_RECORD = /^docs\/(?:.*\/)?validation\/./u;
const FOLDER_OF_A_FEATURE = /^docs\/features\/[^/]+\/[^/]+\/([^/]+)\/./u;
const REWRITTEN_FOLDERS = new Set(['spec', 'plan', 'runs', 'design', 'audit', 'screenshots']);

export const gate = defineGate({
  judgedOn: 'change',
  scope: /^. docs\//u,
  subjects: ({ listChanges }) => listChanges().map((change) => ({ at: change.path, change })),
  judge: ({ change }) => {
    if (!DATED_RECORD.test(change.path)) {
      const folder = FOLDER_OF_A_FEATURE.exec(change.path)?.[1];
      if (folder === undefined || REWRITTEN_FOLDERS.has(folder)) return NOT_JUDGED;
      return change.kind === 'edited' || change.kind === 'removed'
        ? declareUnreadable(
            `no one said whether ${folder}/ holds dated records. Name it in this gate`,
          )
        : NOT_JUDGED;
    }
    if (change.kind === 'edited') return refuseAs('a dated record was edited');
    if (change.kind === 'removed') return refuseAs('a dated record was deleted');
    return HOLDS;
  },
  mayJudgeNone: 'a change may touch no record',
  advice:
    'A record tells what was true on the day in its name, so a reader cannot tell it moved. Write a new report instead. If a repository-wide rename reached it, restore it and scope the rename with git checkout HEAD -- <file>.',
});
