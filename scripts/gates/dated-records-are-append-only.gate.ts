import { defineGate, HOLDS, refuseAs } from './runner.core.ts';

const DATED_RECORD = /^docs\/(?:.*\/)?validation\/./u;

export const gate = defineGate({
  judgedOn: 'change',
  scope: /^. docs\//u,
  subjects: ({ listChanges }) => listChanges().map((change) => ({ at: change.path, change })),
  judge: ({ change }) => {
    if (!DATED_RECORD.test(change.path)) return HOLDS;
    if (change.kind === 'edited') return refuseAs('a dated record was edited');
    if (change.kind === 'removed') return refuseAs('a dated record was deleted');
    return HOLDS;
  },
  advice:
    'A record tells what was true on the day in its name, so a reader cannot tell it moved. Write a new report instead. If a repository-wide rename reached it, restore it and scope the rename with git checkout HEAD -- <file>.',
});
