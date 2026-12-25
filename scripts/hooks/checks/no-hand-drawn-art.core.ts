// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';
import { isTestFile } from '../../test-file.core.ts';

const RULE = 'no-hand-drawn-art';
const SITE_ART = /(?:^|\/)apps\/[^/]+\/site\/(?:src\/.*\.(?:tsx|ts|svg)|public\/.*\.svg)$/u;
const PATH_DATA = /\bd(=\{?|: ?)["'`][Mm][^"'`\n]{24,}/u;
const SYNTHESISED_SOUND = /\b(?:createOscillator|OscillatorNode)\b/u;
const DRAWING_ELEMENT = /<(?:path|circle|rect|ellipse|polygon|polyline|line|text)\b/u;
const WRITE_TARGETS = [
  /(?<=(?:>|\btee\s+(?:-a\s+)?)\s*['"]?)[^\s'"<>|;&()]+/gu,
  /(?<=\bopen\(\s*['"])[^'"]+(?=['"]\s*,\s*['"][wa])/gu,
  /(?<=\bwriteFile(?:Sync)?\(\s*['"])[^'"]+/gu,
];
const ASSET_SOURCE = '@AssetSource';

function readString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function readEditTexts(edits: unknown): (string | null)[] {
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, the texts are only joined and searched, and the placeholder carries neither path data nor @AssetSource
  if (!Array.isArray(edits)) return [];
  return edits.map((edit: unknown) =>
    typeof edit === 'object' && edit !== null && 'new_string' in edit
      ? readString(edit.new_string)
      : null,
  );
}

function readWrittenText(toolInput: Readonly<Record<string, unknown>>): string {
  return [
    readString(toolInput['content']),
    readString(toolInput['new_string']),
    readString(toolInput['command']),
    ...readEditTexts(toolInput['edits']),
  ].join('\n');
}

function listWrittenFiles(toolInput: Readonly<Record<string, unknown>>): unknown[] {
  const command = toolInput['command'];
  if (typeof command !== 'string') return [toolInput['file_path']];
  return WRITE_TARGETS.flatMap((pattern) => [...command.matchAll(pattern)].map(([path]) => path));
}

function isMadeByHand(written: string, file: string): boolean {
  return (
    PATH_DATA.test(written) ||
    SYNTHESISED_SOUND.test(written) ||
    (file.endsWith('.svg') && DRAWING_ELEMENT.test(written))
  );
}

export const noHandDrawnArt: Check = {
  name: RULE,
  tools: /^(Write|Edit|MultiEdit|NotebookEdit|Bash)$/u,
  run(input, world) {
    const toolInput = input.tool_input ?? {};
    const written = readWrittenText(toolInput);
    const file = listWrittenFiles(toolInput).find(
      (path): path is string =>
        typeof path === 'string' &&
        SITE_ART.test(path) &&
        !isTestFile(path) &&
        isMadeByHand(written, path),
    );
    if (file === undefined || written.includes(ASSET_SOURCE)) return PASS;
    if (world.readText(file)?.includes(ASSET_SOURCE) === true) return PASS;
    return refuse(RULE, 'wrote a drawing or a sound with no named source, made by hand', [
      'This writes SVG path data, shapes or a synthesised sound into site/src or site/public with no named source, so it is made by hand.',
      'Search free-licensed art instead: icons already installed (lucide-react), iconify, game-icons.net, CC0 packs, and OpenGameArt for recorded sounds.',
      'Composite two to four candidates on the real screen, side by side, publish that image and let the operator pick.',
      "Then put `@AssetSource <url> <license>` in the file and credit it in the app's CREDITS.md.",
    ]);
  },
};
