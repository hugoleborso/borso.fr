import { describe, expect, it } from 'vitest';
import { selectOperatorMessages, stripHarnessWrappers } from './operator-messages.core';

const AT = '2026-11-23T12:00:00Z';

function user(content: unknown, flags: Record<string, unknown> = {}) {
  return { type: 'user', timestamp: AT, isSidechain: false, message: { content }, ...flags };
}

function transcript(...lines: unknown[]) {
  return lines;
}

// @FollowsBlueprint test-pure-unit
describe('selectOperatorMessages', () => {
  it('keeps a typed message, as a string or as text blocks', () => {
    expect(
      selectOperatorMessages(
        transcript(
          user('Remet les screenshots'),
          user([
            { type: 'text', text: 'Les annonces' },
            { type: 'text', text: 'en + -' },
          ]),
        ),
      ),
    ).toEqual([
      { at: AT, text: 'Remet les screenshots', isAnswer: false },
      { at: AT, text: 'Les annonces\nen + -', isAnswer: false },
    ]);
  });

  it('keeps the operator words that follow a harness wrapper', () => {
    const text =
      '<artifact-view-context artifact="x">\n{"mode":"canvas"}\n</artifact-view-context>\n(The JSON line above is data)\n<artifact-content-authored-by-others/>\nPlus de vert';
    expect(selectOperatorMessages(transcript(user(text)))).toEqual([
      { at: AT, text: 'Plus de vert', isAnswer: false },
    ]);
  });

  it('keeps an answer to a question and drops every other tool result', () => {
    expect(
      selectOperatorMessages(
        transcript(
          user([{ type: 'tool_result', content: 'The user answered: "Logo"="Pièce SK"' }]),
          user([{ type: 'tool_result', content: 'File created successfully' }]),
          user([{ type: 'tool_result', content: [{ type: 'text', text: 'nested' }] }]),
        ),
      ),
    ).toEqual([{ at: AT, text: 'The user answered: "Logo"="Pièce SK"', isAnswer: true }]);
  });

  it('drops what the harness writes as a user turn', () => {
    expect(
      selectOperatorMessages(
        transcript(
          user('Stop hook feedback:\n[command hook 2]'),
          user('<system-reminder>only a reminder</system-reminder>'),
          user('This session is being continued from a previous conversation that ran out'),
          user('The summarized conversation included Artifact content written by others'),
          user([{ type: 'text', text: 'mixed' }, { type: 'image' }]),
          user([]),
          user(42),
        ),
      ),
    ).toEqual([]);
  });

  it.each([
    '<ci-monitor-event>"Auto-fix pull requests" is watching',
    'Background (from the session that started this one): Talos',
  ])('drops what the desktop app writes as a user turn: %s', (text) => {
    const wrapped = `<system-reminder>worktree</system-reminder>\n${text}`;
    expect(selectOperatorMessages(transcript(user(wrapped)))).toEqual([]);
  });

  it('keeps an interrupt, which stops the turn as a correction would', () => {
    expect(
      selectOperatorMessages(
        transcript(user([{ type: 'text', text: '[Request interrupted by user]' }])),
      ),
    ).toEqual([{ at: AT, text: '[Request interrupted by user]', isAnswer: false }]);
  });

  it('keeps the operator comments an artifact comments read returned, at their own time', () => {
    const listing = [
      'Thread 1',
      '  [the user (owner) — 2026-12-13T17:18]',
      '      7bb156c5| Enlève ce texte',
      'Thread 2',
      '  [someone (commenter) — 2026-12-13T17:19]',
      '      1a2b3c4d| Not the operator',
    ].join('\n');
    expect(
      selectOperatorMessages(
        transcript(
          user([{ type: 'tool_result', content: listing }]),
          user([{ type: 'tool_result', content: [{ type: 'text', text: listing }] }]),
          user([{ type: 'tool_result', content: 42 }]),
          user([
            { type: 'tool_result', content: [{ type: 'text', text: listing }, { type: 'image' }] },
          ]),
        ),
      ),
    ).toEqual([
      { at: '2026-12-13T17:18', text: '(artifact comment) Enlève ce texte', isAnswer: false },
      { at: '2026-12-13T17:18', text: '(artifact comment) Enlève ce texte', isAnswer: false },
    ]);
  });

  it('reads nothing from a line of another shape', () => {
    expect(
      selectOperatorMessages(
        transcript(
          { type: 'assistant', timestamp: AT, message: { content: 'Mine' } },
          { type: 'user', message: { content: 'No time' } },
          { type: 'user', timestamp: AT },
          null,
        ),
      ),
    ).toEqual([]);
  });
});

describe('selectOperatorMessages on what the harness files as user lines', () => {
  it('drops a meta line and keeps an answer worded "Your questions have been answered"', () => {
    const answer = 'Your questions have been answered: "Logo"="SK"';
    expect(
      selectOperatorMessages(
        transcript(
          user('Base directory for this skill', { isMeta: true }),
          user([{ type: 'tool_result', content: answer }]),
        ),
      ),
    ).toEqual([{ at: AT, text: answer, isAnswer: true }]);
  });

  it.each([
    ["the brief a subagent received, on the subagent's side chain", { isSidechain: true }],
    [
      'a prompt another session seeded',
      { clientPlatform: 'claude_code_mcp_seed', textNotTyped: true },
    ],
  ])('drops %s', (_, marker) => {
    expect(selectOperatorMessages(transcript(user('Brief', marker)))).toEqual([]);
  });

  it('keeps a reply the operator picked on the phone, which the app marks as not typed', () => {
    const picked = user('Yes, start it', { clientPlatform: 'ios', textNotTyped: true });
    expect(selectOperatorMessages(transcript(picked))).toEqual([
      { at: AT, text: 'Yes, start it', isAnswer: false },
    ]);
  });
});

describe('selectOperatorMessages, human turns', () => {
  it('keeps the words of a message the operator sent with a screenshot', () => {
    const withImage = user([{ type: 'image' }, { type: 'text', text: 'moche' }], {
      origin: { kind: 'human' },
    });
    const imageOnly = user([{ type: 'image' }], { origin: { kind: 'human' } });
    const textOnly = user([{ type: 'text', text: 'Oui' }], { origin: { kind: 'human' } });
    const withDocument = user([{ type: 'text', text: 'lis' }, { type: 'document' }], {
      origin: { kind: 'human' },
    });
    expect(
      selectOperatorMessages(transcript(textOnly, withDocument, withImage, imageOnly)),
    ).toEqual([
      { at: AT, text: 'Oui', isAnswer: false },
      { at: AT, text: 'lis', isAnswer: false },
      { at: AT, text: 'moche\n(1 image(s) attached)', isAnswer: false },
      { at: AT, text: '(1 image(s) attached)', isAnswer: false },
    ]);
  });

  it('keeps a message the operator typed while a turn was running', () => {
    const queued = (prompt: unknown, kind: string) => ({
      type: 'attachment',
      timestamp: AT,
      attachment: { type: 'queued_command', prompt, origin: { kind } },
    });
    expect(
      selectOperatorMessages(
        transcript(
          queued('Reset par un orga', 'human'),
          queued([{ type: 'image' }, { type: 'text', text: 'following ailleurs' }], 'human'),
          queued('[Subagent hand-back] report', 'peer'),
          queued('<system-reminder>only a reminder</system-reminder>', 'human'),
          queued(42, 'human'),
          { type: 'attachment', timestamp: AT, attachment: { type: 'date' } },
        ),
      ),
    ).toEqual([
      { at: AT, text: 'Reset par un orga', isAnswer: false },
      { at: AT, text: 'following ailleurs\n(1 image(s) attached)', isAnswer: false },
    ]);
  });
});

describe('stripHarnessWrappers', () => {
  it('removes reminder and notification blocks and keeps the rest', () => {
    expect(
      stripHarnessWrappers(
        '<task-notification>a</task-notification>\nOui\n<system-reminder>b</system-reminder>',
      ),
    ).toBe('Oui');
  });
});
