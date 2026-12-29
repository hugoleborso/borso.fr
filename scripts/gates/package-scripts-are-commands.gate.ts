import { readObject } from './json.utils.ts';
import { defineGate, judgeFindings } from './runner.core.ts';

const BARE_VERSION = /^[~^]?\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/u;

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /package\.json$/u,
  subjects: ({ list }) => list(/(?:^|\/)package\.json$/u).map((at) => ({ at })),
  isTouched: ({ at }, { paths }) => paths.has(at),
  judge: ({ at }, { read }) =>
    judgeFindings(
      Object.entries(readObject(readObject(JSON.parse(read(at))).scripts))
        .filter(([, command]) => BARE_VERSION.test(String(command).trim()))
        .map(([name, command]) => ({
          why: `script "${name} -> ${String(command)}" is a version, not a command`,
        })),
    ),
  advice:
    'A script whose whole value is a version is a botched edit, almost always a regex that matched the scripts block while rewriting dependency versions. Restore the command. See docs/dantotsus/the-regex-that-rewrote-a-script-into-a-version.md.',
});
