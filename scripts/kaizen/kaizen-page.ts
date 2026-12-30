import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import {
  describeRefusal,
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
const USAGE = `Usage: kaizen-page.ts check <kaizen.json>
       kaizen-page.ts build <page.html> <subject> <state> <kaizen.json>...`;

function readKaizen(file: string): SourcedKaizen {
  const parsed = kaizenSchema.safeParse(JSON.parse(readFileSync(file, 'utf8')));
  if (!parsed.success) throw new Error(`${file}\n${describeRefusal(parsed.error)}`);
  const beside = (name: string) => join(dirname(file), name);
  return {
    kaizen: parsed.data,
    sources: {
      readCode: ({ path, commit }) =>
        execFileSync('git', ['show', `${commit}:${path}`], { encoding: 'utf8' }),
      readBeside: (name) => readFileSync(beside(name), 'utf8'),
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
    renderKaizenPage(shell, { subject: first, state: '' }, [readKaizen(first)]);
    return `${first} holds a whole kaizen, and git gave each of its snippets`;
  }
  const [subject, state, ...files] = rest;
  if (command !== 'build' || first === undefined || state === undefined || files.length === 0) {
    throw new Error(USAGE);
  }
  writeFileSync(
    first,
    renderKaizenPage(shell, { subject: String(subject), state }, files.map(readKaizen)),
  );
  return `${first} holds ${String(files.length)} kaizens`;
}

try {
  process.stdout.write(`${run(process.argv.slice(2))}\n`);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
