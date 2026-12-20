import { describe, expect, it } from 'vitest';
import {
  extractExample,
  renderBlueprint,
  renderLayer,
  renderList,
  renderUnknown,
  selectBlueprints,
  type ShownBlueprint,
} from './show.core';

function makeBlueprint(overrides: Partial<ShownBlueprint>): ShownBlueprint {
  return {
    id: 'service-orchestration',
    name: 'Service Orchestration',
    usage: 'Use for a workflow that reads, decides, then writes.',
    description: 'Reads, decides in the core, writes.',
    filePath: 'apps/pragma/api/src/punch/punch.service.ts',
    lineNumber: 2,
    layer: 'service',
    isTest: false,
    followerCount: 3,
    ...overrides,
  };
}

describe('selectBlueprints', () => {
  const orchestration = makeBlueprint({});
  const outbox = makeBlueprint({ id: 'service-outbox', followerCount: 9 });
  const audit = makeBlueprint({ id: 'service-audit', followerCount: 9 });
  const core = makeBlueprint({ id: 'core-decision', layer: 'core' });

  it('selects the one blueprint an identifier names', () => {
    expect(selectBlueprints('service-outbox', [orchestration, outbox, core])).toEqual({
      kind: 'blueprint',
      blueprint: outbox,
    });
  });

  it('prefers an identifier over a layer of the same name', () => {
    const namedLikeItsLayer = makeBlueprint({ id: 'service' });

    expect(selectBlueprints('service', [orchestration, namedLikeItsLayer])).toEqual({
      kind: 'blueprint',
      blueprint: namedLikeItsLayer,
    });
  });

  it('lists the blueprints of a layer, most followed first and then by identifier', () => {
    expect(selectBlueprints('service', [orchestration, outbox, core, audit])).toEqual({
      kind: 'layer',
      layer: 'service',
      blueprints: [audit, outbox, orchestration],
    });
  });

  it('answers an unknown name with the identifiers that contain it, in order', () => {
    expect(selectBlueprints('service-', [outbox, core, audit])).toEqual({
      kind: 'unknown',
      query: 'service-',
      nearIds: ['service-audit', 'service-outbox'],
    });
  });

  it('answers a name nothing resembles with no suggestion', () => {
    expect(selectBlueprints('zz', [core])).toEqual({ kind: 'unknown', query: 'zz', nearIds: [] });
  });
});

describe('extractExample', () => {
  const source = [
    "import { x } from './x';",
    '',
    '/**',
    ' * @Blueprint service-orchestration',
    ' * @BlueprintName Service Orchestration',
    ' */',
    '// @FollowsBlueprint named-domain-error',
    '',
    'export async function registerPunch(input: Input): Promise<Punch> {',
    '  if (!input.ok) {',
    '    throw new Error();',
    '  } else {',
    '',
    '    return write(input);',
    '  }',
    '}',
    '',
    'export function next(): void {}',
  ].join('\n');

  it('reads from the top of the comment block to the end of the declaration under it', () => {
    expect(extractExample(source, 4)).toBe(
      [
        '/**',
        ' * @Blueprint service-orchestration',
        ' * @BlueprintName Service Orchestration',
        ' */',
        '// @FollowsBlueprint named-domain-error',
        '',
        'export async function registerPunch(input: Input): Promise<Punch> {',
        '  if (!input.ok) {',
        '    throw new Error();',
        '  } else {',
        '',
        '    return write(input);',
        '  }',
        '}',
      ].join('\n'),
    );
  });

  it('reads a declaration that closes with a parenthesis or a bracket to its last line', () => {
    const lines = [
      '/** @Blueprint config */',
      'export default defineConfig(',
      '  [',
      '    1,',
      '  ],',
      ');',
      'const after = 1;',
    ];

    expect(extractExample(lines.join('\n'), 1)).toBe(lines.slice(0, 6).join('\n'));
  });

  it('reads a one-line declaration alone', () => {
    const lines = ['/** @Blueprint flag */', 'export type Flag = boolean;', 'const after = 1;'];

    expect(extractExample(lines.join('\n'), 1)).toBe(lines.slice(0, 2).join('\n'));
  });

  it('keeps a nested declaration to the lines at its own depth', () => {
    const lines = [
      'class Stack {',
      '  /**',
      '   * @Blueprint nested',
      '   */',
      '  build(): void {',
      '    run();',
      '  }',
      '  other(): void {}',
      '}',
    ];

    expect(extractExample(lines.join('\n'), 3)).toBe(lines.slice(1, 7).join('\n'));
  });

  it('reads to the end of the file when the declaration is the last one', () => {
    const lines = ['// @Blueprint last', 'export const last = {', '  a: 1,', '};', ''];

    expect(extractExample(lines.join('\n'), 1)).toBe(lines.slice(0, 4).join('\n'));
  });

  it('returns the comment alone when no declaration follows it', () => {
    const lines = ['const before = 1;', '// @Blueprint orphan', '// a closing note', ''];

    expect(extractExample(lines.join('\n'), 2)).toBe(lines.slice(1, 3).join('\n'));
  });
});

describe('renderBlueprint', () => {
  it('prints the identifier, the path, the usage note, the marker to write and the source', () => {
    const content = ['/**', ' * @Blueprint service-orchestration', ' */', 'export const a = 1;'];

    expect(renderBlueprint(makeBlueprint({}), content.join('\n'))).toBe(
      [
        '# service-orchestration (Service Orchestration)',
        '',
        'Layer: service (3 follower(s))',
        'Path: apps/pragma/api/src/punch/punch.service.ts:2',
        'Usage: Use for a workflow that reads, decides, then writes.',
        'Marker: // @FollowsBlueprint service-orchestration',
        '',
        '```ts',
        ...content,
        '```',
        '',
      ].join('\n'),
    );
  });

  it('says when the blueprint is one for tests', () => {
    const rendered = renderBlueprint(makeBlueprint({ isTest: true }), '// @Blueprint x');

    expect(rendered).toContain('Layer: service (test, 3 follower(s))');
  });
});

describe('renderLayer', () => {
  it('prints one line per blueprint, in the order given, and how to read one', () => {
    const first = makeBlueprint({});
    const second = makeBlueprint({ id: 'service-outbox', usage: 'Use for an outbox.' });

    expect(renderLayer('service', [first, second])).toBe(
      [
        '# Blueprints of the service layer, most followed first',
        '',
        '- service-orchestration (3 follower(s), apps/pragma/api/src/punch/punch.service.ts:2): Use for a workflow that reads, decides, then writes.',
        '- service-outbox (3 follower(s), apps/pragma/api/src/punch/punch.service.ts:2): Use for an outbox.',
        '',
        'Run `scripts/blueprint.sh show <id>` for the source of one.',
        '',
      ].join('\n'),
    );
  });
});

describe('renderList', () => {
  it('groups by layer in alphabetical order, each most followed first', () => {
    const quiet = makeBlueprint({ id: 'service-b', usage: 'Use b.', followerCount: 1 });
    const busy = makeBlueprint({ id: 'service-a', usage: 'Use a.', followerCount: 4 });
    const core = makeBlueprint({ id: 'core-x', layer: 'core', usage: 'Use x.', followerCount: 0 });
    const location = 'apps/pragma/api/src/punch/punch.service.ts:2';

    expect(renderList([quiet, busy, core])).toBe(
      [
        '## core',
        '',
        `- core-x (0 follower(s), ${location}): Use x.`,
        '',
        '## service',
        '',
        `- service-a (4 follower(s), ${location}): Use a.`,
        `- service-b (1 follower(s), ${location}): Use b.`,
        '',
      ].join('\n'),
    );
  });
});

describe('renderUnknown', () => {
  it('names the query and the command that lists every blueprint', () => {
    expect(renderUnknown('zz', [])).toBe(
      'No blueprint and no layer is named `zz`. Run `scripts/blueprint.sh list` to see every blueprint by layer.',
    );
  });

  it('offers the near identifiers when there are some', () => {
    expect(renderUnknown('orch', ['a-orch', 'b-orch'])).toBe(
      'No blueprint and no layer is named `orch`. Did you mean: a-orch, b-orch? Run `scripts/blueprint.sh list` to see every blueprint by layer.',
    );
  });
});
