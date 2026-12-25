import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { noHandDrawnArt } from './no-hand-drawn-art.core.ts';

const SITE_FILE = '/repository/apps/pragma/site/src/Eye.tsx';
const SOURCED_FILE = '/repository/apps/pragma/site/src/Sourced.tsx';
const PATH_DATA = 'M10 10 L 20 20 L 30 30 L 40 40 L 50 50 Z';
const PUBLIC_SVG = '/repository/apps/last-loop-lepin/site/public/favicon.svg';
const INVENTED_FAVICON = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="Last Loop Lépin">',
  '  <rect width="32" height="32" rx="6" fill="#0a0b0d" />',
  '  <circle cx="16" cy="16" r="8" fill="none" stroke="#60e56b" stroke-width="3" />',
  '</svg>',
].join('\n');

const WORLD: HookWorld = {
  projectDirectory: '/repository',
  readEnvironment: () => undefined,
  readText: (path) =>
    path === SOURCED_FILE ? '// @AssetSource https://game-icons.net/eye CC-BY\n' : null,
  run: () => ({ status: 0, stdout: '', stderr: '' }),
};

function buildInput(toolInput?: Record<string, unknown>, toolName = 'Write'): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: toolName, tool_input: toolInput };
}

// @FollowsBlueprint test-pure-unit
describe('noHandDrawnArt', () => {
  it('answers the tools its settings matcher names', () => {
    for (const tool of ['Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Bash']) {
      expect(noHandDrawnArt.tools?.test(tool)).toBe(true);
    }
    expect(noHandDrawnArt.tools?.test('Read')).toBe(false);
  });

  it('refuses path data with no named source, which the operator rejects on sight', () => {
    expect(
      noHandDrawnArt.run(
        buildInput({ file_path: SITE_FILE, content: `<path d="${PATH_DATA}" />` }),
        WORLD,
      ),
    ).toEqual({
      kind: 'refuse',
      rule: 'no-hand-drawn-art',
      summary: 'wrote a drawing or a sound with no named source, made by hand',
      lines: [
        '[no-hand-drawn-art] This writes SVG path data, shapes or a synthesised sound into site/src or site/public with no named source, so it is made by hand.',
        '[no-hand-drawn-art] Search free-licensed art instead: icons already installed (lucide-react), iconify, game-icons.net, CC0 packs, and OpenGameArt for recorded sounds.',
        '[no-hand-drawn-art] Composite two to four candidates on the real screen, side by side, publish that image and let the operator pick.',
        "[no-hand-drawn-art] Then put `@AssetSource <url> <license>` in the file and credit it in the app's CREDITS.md.",
      ],
    });
  });

  it.each([
    ['an Edit object literal', 'Edit', { file_path: SITE_FILE, new_string: `d: '${PATH_DATA}'` }],
    [
      'a MultiEdit template literal',
      'MultiEdit',
      {
        file_path: SITE_FILE.replace('.tsx', '.svg'),
        edits: [{ old_string: 'a' }, 'not an edit', null, { new_string: `d={\`${PATH_DATA}\`}` }],
      },
    ],
    [
      'a Write of the favicon PR #493 invented, made of shapes in site/public',
      'Write',
      { file_path: PUBLIC_SVG, content: INVENTED_FAVICON },
    ],
    [
      'a Write of the tones PR #580 first synthesised for a dice roll',
      'Write',
      {
        file_path: SITE_FILE.replace('.tsx', '.ts'),
        content: 'const tone = context.createOscillator();',
      },
    ],
    [
      'an Edit that builds the oscillator itself',
      'Edit',
      { file_path: SITE_FILE, new_string: 'const tone = new OscillatorNode(context);' },
    ],
    [
      'a Bash heredoc into a relative site/src path',
      'Bash',
      {
        command: `cat > apps/pragma/site/src/Eye.tsx <<'EOF'\n<path d="${PATH_DATA}" />\nEOF`,
      },
    ],
    [
      'a Bash append to a quoted site/public svg after an unrelated redirect',
      'Bash',
      { command: `echo '<circle r="8" />' 2>/dev/null >> "${PUBLIC_SVG}"` },
    ],
    ['a Bash tee -a', 'Bash', { command: `printf '<line x1="0" />' | tee -a ${PUBLIC_SVG}` }],
    ['a Bash tee', 'Bash', { command: `printf '<text>3L</text>' | tee ${PUBLIC_SVG}` }],
    [
      'a python open in write mode',
      'Bash',
      { command: `python3 -c "open('${PUBLIC_SVG}', 'w').write('<ellipse />')"` },
    ],
    [
      'a node writeFileSync',
      'Bash',
      { command: `node -e "fs.writeFileSync('${PUBLIC_SVG}', '<polygon />')"` },
    ],
    [
      'a node writeFile',
      'Bash',
      { command: `node -e "fs.writeFile( '${PUBLIC_SVG}', '<polyline />')"` },
    ],
  ])('refuses art made by hand, written through %s', (_shape, tool, toolInput) => {
    expect(noHandDrawnArt.run(buildInput(toolInput, tool), WORLD).kind).toBe('refuse');
  });

  it.each([
    [
      'a source named in the written text',
      { file_path: SITE_FILE, content: `// @AssetSource https://x CC0\n<path d="${PATH_DATA}" />` },
    ],
    [
      'a source already named in the file on disk',
      { file_path: SOURCED_FILE, new_string: `d: '${PATH_DATA}'` },
    ],
    [
      'a test file',
      { file_path: SITE_FILE.replace('.tsx', '.test.tsx'), content: `d="${PATH_DATA}"` },
    ],
    [
      'a file outside a site source folder',
      { file_path: '/repository/docs/Eye.tsx', content: `d="${PATH_DATA}"` },
    ],
    [
      'path data shorter than 24 characters',
      { file_path: SITE_FILE, content: '<path d="M0 0 L 1 1 Z" />' },
    ],
    [
      'path data broken across lines, which the line-based grep never joined',
      { file_path: SITE_FILE, content: '<path d="M10\n10 L 20 20 L 30 30 L 40 40 Z" />' },
    ],
    ['edits that are not a list', { file_path: SITE_FILE, edits: 'none' }],
    ['content that is not text', { file_path: SITE_FILE, content: [`d="${PATH_DATA}"`] }],
    ['a file path that is not text', { file_path: [SITE_FILE], content: `d="${PATH_DATA}"` }],
    [
      'the PR #493 favicon once it names its source',
      {
        file_path: PUBLIC_SVG,
        content: `<!-- @AssetSource https://x CC0 -->\n${INVENTED_FAVICON}`,
      },
    ],
    [
      'shapes in a site/src component, where only path data counts',
      { file_path: SITE_FILE, content: '<rect width="32" height="32" /><circle r="8" />' },
    ],
    [
      'a site/public file that is not an svg',
      { file_path: PUBLIC_SVG.replace('.svg', '.json'), content: `"d": "${PATH_DATA}"` },
    ],
    [
      'an svg with no drawing element, such as a <pattern> wrapper',
      { file_path: PUBLIC_SVG, content: '<svg><defs><pattern id="p" /></defs></svg>' },
    ],
    [
      'path data split across two edits, since no single edit writes it',
      { file_path: SITE_FILE, edits: [{ new_string: 'd="M' }, { new_string: PATH_DATA }] },
    ],
  ])('lets %s through', (_shape, toolInput) => {
    expect(noHandDrawnArt.run(buildInput(toolInput), WORLD)).toBe(PASS);
  });

  it('passes a call that names no file, such as a Bash call', () => {
    expect(noHandDrawnArt.run(buildInput(undefined, 'Bash'), WORLD)).toBe(PASS);
  });

  it.each([
    ['a cat that only reads an svg', `cat ${PUBLIC_SVG}`],
    [
      'a read redirected outside a site folder',
      `grep -n '<path d="${PATH_DATA}"' ${SITE_FILE} > /tmp/out.txt`,
    ],
    ['a python open in read mode', `python3 -c "print(open('${PUBLIC_SVG}', 'r').read())"`],
    [
      'a heredoc that names its source',
      `cat > ${PUBLIC_SVG} <<'EOF'\n<!-- @AssetSource https://x CC0 -->\n${INVENTED_FAVICON}\nEOF`,
    ],
    ['a write to a test file', `echo 'd="${PATH_DATA}"' > apps/pragma/site/src/Eye.test.tsx`],
    ['a write into a sourced file on disk', `echo 'd="${PATH_DATA}"' >> ${SOURCED_FILE}`],
  ])('lets a Bash call through for %s', (_shape, command) => {
    expect(noHandDrawnArt.run(buildInput({ command }, 'Bash'), WORLD)).toBe(PASS);
  });
});
