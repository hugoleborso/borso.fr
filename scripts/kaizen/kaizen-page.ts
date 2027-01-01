import { execFileSync } from 'node:child_process';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { createHighlighter } from 'shiki';
import {
  describeRefusal,
  findLastRemarks,
  kaizenSchema,
  renderKaizenPage,
  type SourcedKaizen,
} from './kaizen-page.core.ts';

const SHELL = '.claude/skills/humanizer/page-shell.html';
const PICTURE_TYPES: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};
const LANGUAGES = ['ts', 'tsx', 'js', 'mjs', 'md', 'json', 'css', 'sql', 'sh', 'yaml', 'yml'];
const highlighter = await createHighlighter({
  themes: ['github-light', 'github-dark'],
  langs: LANGUAGES,
});
const USAGE = `Usage: kaizen-page.ts check <kaizen.json>
       kaizen-page.ts build <page.html> <subject> <state> <kaizen.json>...`;

const CLAUDE = process.env['CLAUDE_CONFIG_DIR'] ?? join(homedir(), '.claude');

const readRuns = (): readonly unknown[] =>
  globSync(join(CLAUDE, 'projects/*/*/workflows/wf_*.json')).map((journal): unknown =>
    JSON.parse(readFileSync(journal, 'utf8')),
  );

function readKaizen(file: string, runs: readonly unknown[]): SourcedKaizen {
  const parsed = kaizenSchema.safeParse(JSON.parse(readFileSync(file, 'utf8')));
  if (!parsed.success) throw new Error(`${file}\n${describeRefusal(parsed.error)}`);
  const beside = (name: string) => join(dirname(file), name);
  return {
    kaizen: parsed.data,
    remarks: findLastRemarks(runs, resolve(file)),
    sources: {
      readCode: ({ path, commit }) =>
        execFileSync('git', ['show', `${commit}:${path}`], { encoding: 'utf8' }),
      readBeside: (name) => readFileSync(beside(name), 'utf8'),
      paintCode: (code, { path, marked }) => {
        const language = extname(path).slice(1);
        return highlighter.codeToHtml(code, {
          lang: LANGUAGES.includes(language) ? language : 'text',
          themes: { light: 'github-light', dark: 'github-dark' },
          defaultColor: 'light-dark()',
          transformers: [
            {
              pre: (pre) => ({ ...pre, properties: { tabindex: '0' } }),
              line(line, number) {
                if (marked.includes(number)) this.addClassToHast(line, 'cut');
              },
            },
          ],
        });
      },
      readPicture: (name) => {
        const type = PICTURE_TYPES[extname(name)];
        if (type === undefined) throw new Error(`${name} is not a png, a jpg or a webp`);
        return `data:${type};base64,${readFileSync(beside(name)).toString('base64')}`;
      },
    },
  };
}

function run([command, first, ...rest]: readonly string[]): string {
  const shell = readFileSync(SHELL, 'utf8');
  if (command === 'check' && first !== undefined) {
    renderKaizenPage(shell, { subject: first, state: '' }, [readKaizen(first, [])]);
    return `${first} holds a whole kaizen, and git gave each of its snippets`;
  }
  const [subject, state, ...files] = rest;
  if (command !== 'build' || first === undefined || state === undefined || files.length === 0) {
    throw new Error(USAGE);
  }
  const runs = readRuns();
  const all = files.map((file) => readKaizen(file, runs));
  writeFileSync(first, renderKaizenPage(shell, { subject: String(subject), state }, all));
  return `${first} holds ${String(files.length)} kaizens`;
}

try {
  process.stdout.write(`${run(process.argv.slice(2))}\n`);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
