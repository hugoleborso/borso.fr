import { describe, expect, it } from 'vitest';
import {
  type Check,
  describeRefusedCall,
  PASS,
  refuse,
  renderOutcome,
  selectChecksFor,
} from './check.core.ts';

const EVERY_TOOL: Check = { name: 'every', tools: null, run: () => PASS };
const BASH_ONLY: Check = { name: 'bash', tools: /^Bash$/u, run: () => PASS };

// @FollowsBlueprint test-pure-unit
describe('selectChecksFor', () => {
  it('keeps a check with no matcher and one whose matcher names the tool', () => {
    expect(selectChecksFor([EVERY_TOOL, BASH_ONLY], 'Bash')).toEqual([EVERY_TOOL, BASH_ONLY]);
  });

  it('drops a check whose matcher names another tool, and reads a missing tool as none', () => {
    expect(selectChecksFor([EVERY_TOOL, BASH_ONLY], undefined)).toEqual([EVERY_TOOL]);
  });

  it('matches a missing tool as an empty name', () => {
    const NO_TOOL: Check = { name: 'none', tools: /^$/u, run: () => PASS };

    expect(selectChecksFor([NO_TOOL], undefined)).toEqual([NO_TOOL]);
  });
});

describe('renderOutcome', () => {
  it('refuses with every refusal line, tagged by rule, and says nothing ran before a tool', () => {
    const outcome = renderOutcome({ hook_event_name: 'PreToolUse' }, [
      refuse('no-prettier', 'ran Prettier', ['Use oxfmt.']),
      { kind: 'context', text: 'ignored once something refuses' },
    ]);

    expect(outcome).toEqual({
      exitCode: 2,
      stdout: '',
      stderr:
        '[no-prettier] Use oxfmt.\n' +
        '[hook] Nothing in this call ran. In a chained command, rerun the other steps on their own.\n',
      refusals: [{ rule: 'no-prettier', summary: 'ran Prettier' }],
    });
  });

  it('refuses after a tool ran without claiming that nothing ran', () => {
    expect(
      renderOutcome({ hook_event_name: 'PostToolUse' }, [
        refuse('lint', 'broke a rule', ['Fix it.']),
      ]).stderr,
    ).toBe('[lint] Fix it.\n');
  });

  it('blocks a stop with every reason', () => {
    expect(
      renderOutcome({ hook_event_name: 'Stop' }, [
        { kind: 'block', reason: 'first' },
        { kind: 'block', reason: 'second' },
      ]),
    ).toEqual({
      exitCode: 0,
      stdout: '{"decision":"block","reason":"first\\n\\nsecond"}',
      stderr: '',
      refusals: [],
    });
  });

  it('joins every context for the event that fired', () => {
    expect(
      renderOutcome({ hook_event_name: 'PostToolUse' }, [
        { kind: 'context', text: 'a' },
        PASS,
        { kind: 'context', text: 'b' },
      ]),
    ).toEqual({
      exitCode: 0,
      stdout:
        '{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"a\\n\\nb"}}',
      stderr: '',
      refusals: [],
    });
  });

  it('hands back the call with its command rewritten, beside every note', () => {
    expect(
      renderOutcome(
        { hook_event_name: 'PreToolUse', tool_input: { command: 'git push | tail', timeout: 5 } },
        [
          { kind: 'context', text: 'a' },
          { kind: 'rewrite', command: 'set -o pipefail; git push | tail', text: 'b' },
        ],
      ).stdout,
    ).toBe(
      '{"hookSpecificOutput":{"hookEventName":"PreToolUse",' +
        '"updatedInput":{"command":"set -o pipefail; git push | tail","timeout":5},"additionalContext":"a\\n\\nb"}}',
    );
  });

  it('prints nothing when every check passes', () => {
    expect(renderOutcome({ hook_event_name: 'PreToolUse' }, [PASS])).toEqual({
      exitCode: 0,
      stdout: '',
      stderr: '',
      refusals: [],
    });
  });
});

describe('describeRefusedCall', () => {
  it('names the tool and the command it was refused', () => {
    expect(
      describeRefusedCall({
        hook_event_name: 'PreToolUse',
        tool_name: 'Bash',
        tool_input: { command: 'git push\n  --force' },
      }),
    ).toBe('Bash git push --force');
  });

  it('names the file an edit was refused on, and the URL of a fetch', () => {
    expect(
      describeRefusedCall({
        hook_event_name: 'PreToolUse',
        tool_name: 'Edit',
        tool_input: { file_path: 'CLAUDE.md' },
      }),
    ).toBe('Edit CLAUDE.md');
    expect(
      describeRefusedCall({
        hook_event_name: 'PreToolUse',
        tool_name: 'WebFetch',
        tool_input: { url: 'https://example.com' },
      }),
    ).toBe('WebFetch https://example.com');
  });

  it('keeps both ends of a long command, where a chain puts the step a hook refused', () => {
    const described = describeRefusedCall({
      hook_event_name: 'PreToolUse',
      tool_name: 'Bash',
      tool_input: { command: `${'a'.repeat(250)} && npx prettier x.ts` },
    });
    expect(described).toBe(`Bash ${'a'.repeat(100)} … ${'a'.repeat(79)} && npx prettier x.ts`);
  });

  it('keeps a command of 200 characters whole', () => {
    const command = 'a'.repeat(200);
    expect(
      describeRefusedCall({
        hook_event_name: 'PreToolUse',
        tool_name: 'Bash',
        tool_input: { command },
      }),
    ).toBe(`Bash ${command}`);
  });

  it('falls back to the tool name, then the event, when the call names no target', () => {
    expect(
      describeRefusedCall({ hook_event_name: 'PreToolUse', tool_name: 'Task', tool_input: {} }),
    ).toBe('Task');
    expect(describeRefusedCall({ hook_event_name: 'Stop' })).toBe('Stop');
  });
});
