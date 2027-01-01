const ANY_COMMAND = 'Bash';

// @FollowsBlueprint core-lookup-table
interface AgentActionTools {
  readonly names: readonly string[];
  readonly isInEverySession: boolean;
}

export const AGENT_ACTIONS = {
  'publish a page': {
    names: [
      'Artifact',
      'mcp__claude-artifacts__publish_files',
      'mcp__claude-artifacts__publish_version',
      'mcp__claude-artifacts__edit_version',
      'mcp__claude-artifacts__create_from_type',
    ],
    isInEverySession: true,
  },
  'start a design': {
    names: ['Artifact', 'mcp__claude-artifacts__guide'],
    isInEverySession: true,
  },
  'start a session': {
    names: ['mcp__claude-code-remote__create_session', 'mcp__ccd_session__start_session'],
    isInEverySession: true,
  },
  'send a message': {
    names: [
      'mcp__claude-code-remote__send_message',
      'mcp__ccd_session_mgmt__send_message',
      'SendMessage',
    ],
    isInEverySession: true,
  },
  'write to a cloud session': {
    names: ['mcp__claude-code-remote__send_message'],
    isInEverySession: false,
  },
  'send a file': { names: ['SendUserFile'], isInEverySession: false },
  'end the turn': { names: ['mcp__ccd_turn__wrap_up', 'WrapUp'], isInEverySession: false },
  'rename a session': {
    names: ['mcp__claude-code-remote__set_session_title'],
    isInEverySession: false,
  },
  'schedule a task': {
    names: ['mcp__claude-code-remote__create_trigger'],
    isInEverySession: false,
  },
  'open a pull request': {
    names: [ANY_COMMAND, 'mcp__github__create_pull_request'],
    isInEverySession: true,
  },
  'edit a pull request': {
    names: [ANY_COMMAND, 'mcp__github__update_pull_request'],
    isInEverySession: true,
  },
  'merge a pull request': {
    names: [ANY_COMMAND, 'mcp__github__merge_pull_request'],
    isInEverySession: true,
  },
  'read a Sentry issue': { names: ['mcp__Sentry__get_issue_activity'], isInEverySession: false },
  'list Sentry issues': { names: ['mcp__Sentry__search_issues'], isInEverySession: false },
  'close a Sentry issue': { names: ['mcp__Sentry__update_issue'], isInEverySession: false },
} as const satisfies Readonly<Record<string, AgentActionTools>>;

export type AgentAction = keyof typeof AGENT_ACTIONS;

export function listToolNames(action: AgentAction): readonly string[] {
  return AGENT_ACTIONS[action].names;
}

const SERVER = /^mcp__.+?__/u;
const UNNAMED_SERVER = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const AN_UNNAMED_SERVER = 'mcp__00000000-0000-0000-0000-000000000000__';

function matchCallsTo(actions: readonly AgentAction[]): RegExp {
  const names = new Set(actions.flatMap(listToolNames));
  const patterns = [...names].flatMap((name) =>
    SERVER.test(name) ? [name, name.replace(SERVER, `mcp__${UNNAMED_SERVER}__`)] : [name],
  );
  return new RegExp(`^(${patterns.join('|')})$`, 'u');
}

function readServer(name: string): string | null {
  return SERVER.exec(name)?.[0] ?? null;
}

export function isOffered(action: AgentAction, offered: ReadonlySet<string>): boolean {
  const names = [...offered];
  const known = names.filter((name) => isCallTo(action, name));
  if (known.some((name) => name !== ANY_COMMAND)) return true;
  const servers = new Set(listToolNames(action).map(readServer));
  const isItsServerThere = names
    .map(readServer)
    .some((server) => server !== null && servers.has(server));
  return known.length > 0 && !isItsServerThere;
}

export function isCallTo(action: AgentAction, toolName: unknown): boolean {
  return matchCallsTo([action]).test(String(toolName));
}

export function onActions(...actions: readonly AgentAction[]): {
  readonly tools: RegExp;
  readonly actions: readonly AgentAction[];
} {
  return { tools: matchCallsTo(actions), actions };
}

export function listNameForms(action: AgentAction): string[] {
  return listToolNames(action).flatMap((name) => [
    ...new Set([name, name.replace(SERVER, AN_UNNAMED_SERVER)]),
  ]);
}

const NAMES = Object.values(AGENT_ACTIONS).flatMap(({ names }) => names);
const NAMES_WITH_NO_SERVER = NAMES.filter((name) => name !== ANY_COMMAND && !SERVER.test(name));
const PARTS_AFTER_A_SERVER = NAMES.filter((name) => SERVER.test(name)).map((name) =>
  name.replace(SERVER, ''),
);

const TYPED_BY_HAND = new RegExp(
  `mcp__(?!\\.\\*)[\\w-]*|(?<=['"|(^])(?:${NAMES_WITH_NO_SERVER.join('|')})(?=['"|)$])|(?<=['"|(^/]_*)(?:${PARTS_AFTER_A_SERVER.join('|')})(?=['"|)$])`,
  'gu',
);

export function listToolNamesTypedIn(source: string): string[] {
  return [...new Set(source.match(TYPED_BY_HAND))];
}
