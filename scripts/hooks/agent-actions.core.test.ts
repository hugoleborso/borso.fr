import { describe, expect, it } from 'vitest';
import {
  isCallTo,
  isOffered,
  listNameForms,
  listToolNamesTypedIn,
  onActions,
} from './agent-actions.core.ts';

// @FollowsBlueprint test-pure-unit
describe('isCallTo', () => {
  it('knows an action under each name an application gives it', () => {
    expect(isCallTo('end the turn', 'WrapUp')).toBe(true);
    expect(isCallTo('end the turn', 'mcp__ccd_turn__wrap_up')).toBe(true);
    expect(isCallTo('end the turn', 'Artifact')).toBe(false);
    expect(isCallTo('end the turn', undefined)).toBe(false);
  });

  it.each(['publish_files', 'publish_version', 'edit_version', 'create_from_type'])(
    'reads %s as publishing a page',
    (name) => {
      expect(isCallTo('publish a page', `mcp__claude-artifacts__${name}`)).toBe(true);
    },
  );
});

describe('a server the application names by an id', () => {
  const SERVER = 'mcp__e4d33a42-21c5-4881-a43b-e92b1c9b4153__';

  it('is read by the tool part of the name', () => {
    expect(isCallTo('publish a page', `${SERVER}publish_files`)).toBe(true);
    expect(isCallTo('merge a pull request', `${SERVER}merge_pull_request`)).toBe(true);
    expect(isCallTo('publish a page', `${SERVER}read_file`)).toBe(false);
  });

  it('is told from another server that has a tool of that name', () => {
    expect(isCallTo('start a design', 'mcp__Claude_Docs__guide')).toBe(false);
    expect(isCallTo('start a design', 'mcp__e4d33a42__guide')).toBe(false);
  });

  it('gives each server tool a second form, and an application tool only its name', () => {
    expect(listNameForms('end the turn')).toEqual([
      'mcp__ccd_turn__wrap_up',
      'mcp__00000000-0000-0000-0000-000000000000__wrap_up',
      'WrapUp',
    ]);
    expect(listNameForms('end the turn').every((name) => isCallTo('end the turn', name))).toBe(
      true,
    );
  });
});

describe('isOffered', () => {
  it.each([
    ['its own tool', ['Bash', 'mcp__github__merge_pull_request'], true],
    ['its own tool and no command', ['mcp__github__merge_pull_request'], true],
    ['a command, where its server is absent', ['Bash', 'Read', 'mcp__Sentry__whoami'], true],
    ['a command, where its server came without the tool', ['Bash', 'mcp__github__get_me'], false],
    ['neither a tool of the action nor a command', ['Read', 'mcp__Sentry__whoami'], false],
    ['nothing', [], false],
  ])('reads a session that offers %s', (_offer, names, expected) => {
    expect(isOffered('merge a pull request', new Set(names))).toBe(expected);
  });
});

describe('onActions', () => {
  it('gives a check the matcher and the actions it declares, each name once and whole', () => {
    const { tools, actions } = onActions('open a pull request', 'merge a pull request');

    expect(tools.flags).toBe('u');
    expect(tools.source.match(/Bash/gu)).toHaveLength(1);
    expect(tools.test('mcp__github__create_pull_request')).toBe(true);
    expect(tools.test('mcp__github__merge_pull_request')).toBe(true);
    expect(tools.test('mcp__github__merge_pull_request_x')).toBe(false);
    expect(tools.test('xBash')).toBe(false);
    expect(actions).toEqual(['open a pull request', 'merge a pull request']);
  });
});

describe('listToolNamesTypedIn', () => {
  it('finds a name typed by hand in a string, a set or a pattern', () => {
    expect(
      listToolNamesTypedIn(
        "tools: /^(Artifact|WrapUp)$/u; new Set(['SendMessage']); `mcp__claude-artifacts__guide`; 'SendMessage'; /^mcp__(?:a|b)$/u",
      ),
    ).toEqual(['Artifact', 'WrapUp', 'SendMessage', 'mcp__claude-artifacts__guide', 'mcp__']);
  });

  it.each([
    ["name.endsWith('__send_message')", 'send_message'],
    ['/publish_files$/u.test(name)', 'publish_files'],
    ["tool === 'create_session'", 'create_session'],
  ])('finds a part of a name in %s', (source, part) => {
    expect(listToolNamesTypedIn(source)).toEqual([part]);
  });

  it('leaves Bash, every MCP tool at once, and a name in a sentence', () => {
    expect(
      listToolNamesTypedIn("/^(?:Bash|mcp__.*)$/u; 'Publish them (Artifact, or SendUserFile)'"),
    ).toEqual([]);
  });
});
