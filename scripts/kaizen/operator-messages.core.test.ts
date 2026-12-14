import { describe, expect, it } from 'vitest';
import {
  listListedPages,
  listLoggedLines,
  readSavedPage,
  selectOperatorMessages,
  stripHarnessWrappers,
} from './operator-messages.core';

const AT = '2026-11-23T12:00:00Z';

function catchall(content: unknown) {
  return { created_at: AT, user: { internal_anthropic_catchall: { message: { content } } } };
}

function page(...events: unknown[]) {
  return { data: events };
}

// @FollowsBlueprint test-pure-unit
describe('selectOperatorMessages', () => {
  it('keeps a typed message, as a string or as text blocks', () => {
    expect(
      selectOperatorMessages(
        page(
          { created_at: AT, user: { message: { content: 'Remet les screenshots' } } },
          catchall([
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
    expect(selectOperatorMessages(page(catchall(text)))).toEqual([
      { at: AT, text: 'Plus de vert', isAnswer: false },
    ]);
  });

  it('keeps an answer to a question and drops every other tool result', () => {
    expect(
      selectOperatorMessages(
        page(
          catchall([{ type: 'tool_result', content: 'The user answered: "Logo"="Pièce SK"' }]),
          catchall([{ type: 'tool_result', content: 'File created successfully' }]),
          catchall([{ type: 'tool_result', content: [{ type: 'text', text: 'nested' }] }]),
        ),
      ),
    ).toEqual([{ at: AT, text: 'The user answered: "Logo"="Pièce SK"', isAnswer: true }]);
  });

  it('drops what the harness writes as a user turn', () => {
    expect(
      selectOperatorMessages(
        page(
          catchall('Stop hook feedback:\n[command hook 2]'),
          catchall('<system-reminder>only a reminder</system-reminder>'),
          catchall([{ type: 'text', text: 'mixed' }, { type: 'image' }]),
          catchall([]),
          catchall(42),
        ),
      ),
    ).toEqual([]);
  });

  it('keeps an interrupt, which stops the turn as a correction would', () => {
    expect(
      selectOperatorMessages(
        page(catchall([{ type: 'text', text: '[Request interrupted by user]' }])),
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
        page(
          catchall([{ type: 'tool_result', content: listing }]),
          catchall([{ type: 'tool_result', content: [{ type: 'text', text: listing }] }]),
          catchall([{ type: 'tool_result', content: 42 }]),
        ),
      ),
    ).toEqual([
      { at: '2026-12-13T17:18', text: '(artifact comment) Enlève ce texte', isAnswer: false },
      { at: '2026-12-13T17:18', text: '(artifact comment) Enlève ce texte', isAnswer: false },
    ]);
  });

  it('reads nothing from a page or an event of another shape', () => {
    expect(selectOperatorMessages({ events: [] })).toEqual([]);
    expect(selectOperatorMessages(page({ created_at: AT, assistant: {} }))).toEqual([]);
    expect(selectOperatorMessages(page({ created_at: AT, user: {} }))).toEqual([]);
  });
});

describe('selectOperatorMessages on what the harness files as user events', () => {
  it('drops a synthetic event and keeps an answer worded "Your questions have been answered"', () => {
    const answer = 'Your questions have been answered: "Logo"="SK"';
    const synthetic = {
      created_at: AT,
      user: { internal_anthropic_catchall: { isSynthetic: true, message: { content: 'Skill' } } },
    };
    expect(
      selectOperatorMessages(page(synthetic, catchall([{ type: 'tool_result', content: answer }]))),
    ).toEqual([{ at: AT, text: answer, isAnswer: true }]);
  });

  it.each([
    ["the brief a subagent received, which carries the subagent's id", { agent_id: 'a26' }],
    [
      'a prompt another session seeded',
      { client_platform: 'claude_code_mcp_seed', text_not_typed: true },
    ],
  ])('drops %s', (_, marker) => {
    const event = {
      created_at: AT,
      user: { internal_anthropic_catchall: { ...marker, message: { content: 'Brief' } } },
    };
    expect(selectOperatorMessages(page(event))).toEqual([]);
  });

  it('keeps a reply the operator picked on the phone, which the app marks as not typed', () => {
    const picked = {
      created_at: AT,
      user: {
        internal_anthropic_catchall: {
          client_platform: 'ios',
          text_not_typed: true,
          message: { content: 'Yes, start it' },
        },
      },
    };
    expect(selectOperatorMessages(page(picked))).toEqual([
      { at: AT, text: 'Yes, start it', isAnswer: false },
    ]);
  });
});

describe('readSavedPage', () => {
  const json = JSON.stringify({ ccr: page() });

  it.each([
    ['after an untrusted-data envelope line', `<other-session nonce="n">\nData.\n    ${json}\n`],
    [
      'split across text blocks',
      JSON.stringify([
        { type: 'text', text: json.slice(0, 5) },
        { type: 'text', text: json.slice(5) },
      ]),
    ],
    ['bare', JSON.stringify(page())],
  ])('reads a page saved %s', (_shape, saved) => {
    expect(readSavedPage(saved)).toEqual(page());
  });

  it('refuses a file that holds no JSON line', () => {
    expect(() => readSavedPage('nothing saved')).toThrow(SyntaxError);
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

function call(id: string, name: string) {
  return JSON.stringify({ message: { content: [{ type: 'tool_use', id, name, input: {} }] } });
}

function result(id: string, content: unknown) {
  return JSON.stringify({
    message: { content: [{ type: 'tool_result', tool_use_id: id, content }] },
  });
}

describe('listListedPages', () => {
  const blocks = [{ type: 'text', text: '{"ccr":{"data":[]}}' }];

  it('finds each list_events page, inline or spilled, and nothing else', () => {
    expect(
      listListedPages([
        JSON.stringify({ type: 'summary' }),
        call('a', 'mcp__claude-code-remote__list_events'),
        result('a', blocks),
        call('b', 'mcp__claude-code-remote__list_events'),
        result('b', 'Error: too long. Output has been saved to /root/x/list_events-1.txt.\nFormat'),
        call('c', 'mcp__claude-code-remote__get_session'),
        result('c', blocks),
        result('d', blocks),
        call('e', 'mcp__claude-code-remote__list_events'),
        result('e', 'Error: the session does not exist'),
        call('f', 'mcp__claude-code-remote__list_events'),
        result(
          'f',
          '<persisted-output>\nOutput too large (55KB). Full output saved to: /root/x/toolu_f.json\n',
        ),
      ]),
    ).toEqual([
      { saved: JSON.stringify(blocks) },
      { spilledTo: '/root/x/list_events-1.txt' },
      { spilledTo: '/root/x/toolu_f.json' },
    ]);
  });
});

describe('listLoggedLines', () => {
  it('finds each friction line a tool printed, anywhere in a page', () => {
    const logged = '\u001B[36m[kaizen]\u001B[0m logged as auditor: the hook fired twice';
    const quoted = `  printf '[kaizen] logged as %s: %s' "$writer"`;
    expect(
      listLoggedLines({ data: [[`Output:\n${logged}`, quoted, 7, null, `${logged}`]] }),
    ).toEqual([
      'logged as auditor: the hook fired twice',
      'logged as auditor: the hook fired twice',
    ]);
  });
});
