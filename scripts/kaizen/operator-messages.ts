#!/usr/bin/env tsx
import { globSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { selectOperatorMessages } from './operator-messages.core';

if (process.argv.includes('--help')) {
  process.stdout.write(
    [
      'Prints what the operator typed in a session, with the time of each message, because the',
      'friction log holds only what the session chose to write down. It takes the id a transcript',
      'under ~/.claude/projects is named after, or reads this session. A hosted sweep cannot reach',
      'another transcript, so it needs this output committed on its branch first.',
      '',
    ].join('\n'),
  );
  process.exit(0);
}

const sessionId = process.argv[2] ?? process.env.CLAUDE_CODE_SESSION_ID;
if (sessionId === undefined) {
  process.stderr.write(
    "operator-messages: CLAUDE_CODE_SESSION_ID is not set, so this session's transcript cannot be found.\n",
  );
  process.exit(1);
}

const projects = join(homedir(), '.claude', 'projects');
const transcripts = globSync(`*/${sessionId}.jsonl`, { cwd: projects });
const events: unknown[] = transcripts.flatMap((transcript) =>
  readFileSync(join(projects, transcript), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line): unknown => JSON.parse(line)),
);
const operatorLines = selectOperatorMessages(events)
  .toSorted((first, second) => first.at.localeCompare(second.at))
  .map(
    (message) =>
      `- [${message.at}]${message.isAnswer ? ' (answer)' : ''} ${message.text.replaceAll('\n', ' ')}`,
  );
process.stdout.write(
  [
    `[operator-messages] ${transcripts.length} transcript(s) read, ${events.length} line(s)`,
    'Typed by the operator:',
    ...new Set(operatorLines),
    '',
  ].join('\n'),
);
