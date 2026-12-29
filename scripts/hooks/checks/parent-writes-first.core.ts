// @FollowsBlueprint utils-pure-module
import { onActions } from '../agent-actions.core.ts';
import { type Check, PASS, refuse } from '../check.core.ts';
import { readRows, type Row } from '../transcript.core.ts';

const RULE = 'parent-writes-first';
const SESSION_ID = /^(?:session|cse)_/u;
const ANSWER_WINDOW_MS = 3_600_000;

const readTime = (row: Row | undefined): number => Date.parse(String(row?.['timestamp']));
const readText = (row: Row): string => JSON.stringify(row).replaceAll('\\', '');
const isDelivery = (row: Row): boolean =>
  row['type'] === 'user' && (!('toolUseResult' in row) || 'notificationsRead' in row);

function hasJustWritten(session: string, rows: readonly Row[]): boolean {
  const sender = `<cross-session-message from-session="session_${session}"`;
  const message = rows.findLast((row) => isDelivery(row) && readText(row).includes(sender));
  const now = readTime(rows.findLast((row) => 'timestamp' in row));
  return now - readTime(message) <= ANSWER_WINDOW_MS;
}

function listParents(own: string, rows: readonly Row[]): readonly (string | undefined)[] {
  return rows
    .flatMap((row) => readText(row).split(`"id":"session_${own}"`).slice(1))
    .flatMap((record) => record.split('"id":"session_').slice(0, 1))
    .map((record) => /"parent_session_id":"session_(\w+)"/u.exec(record)?.[1]);
}

export const parentWritesFirst: Check = {
  name: RULE,
  ...onActions('write to a cloud session'),
  run(input, world) {
    const own = world.readEnvironment('CLAUDE_CODE_REMOTE_SESSION_ID')?.replace(SESSION_ID, '');
    const transcript = world.readText(String(input.transcript_path));
    if (own === undefined || transcript === null) return PASS;
    const target = String(input.tool_input?.['session_id']).replace(SESSION_ID, '');
    const rows = readRows(transcript);
    const parents = listParents(own, rows);
    if (parents.length === 0) {
      return refuse(RULE, 'wrote to a session before knowing which one started this one', [
        'refused: call get_session with no session_id, which names the session that started this one, then send again.',
      ]);
    }
    const parent = parents.find((session) => session !== undefined);
    if (parent === undefined || !['@parent', parent].includes(target)) return PASS;
    if (hasJustWritten(parent, rows)) return PASS;
    return refuse(RULE, 'wrote unasked to the session that started this one', [
      'refused: the session that started this one has not written to it in the last hour, and the operator wants no other message back.',
      'Tell the operator here instead.',
    ]);
  },
};
