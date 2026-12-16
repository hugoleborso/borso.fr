// @FollowsBlueprint utils-pure-module
import { type Check, PASS } from '../check.core.ts';
import { listShellCalls, type ShellCall } from '../shell-command.core.ts';

const OXFMT_BINARY = 'node_modules/.bin/oxfmt';
const PACKAGE_RUNNERS = new Set(['npx', 'bunx', 'exec', 'dlx', 'pnpm', 'yarn']);
const NO_OP = 'true';
const DROPPED_CONTEXT =
  '[no-prettier] This repository formats with oxfmt, and the commit formats what it stages (.husky/pre-commit), so nothing is formatted by hand. The Prettier step of this call was replaced with `true`, and the rest ran.';

function isPrettier(word: string | undefined): boolean {
  return word?.split('/').at(-1) === 'prettier';
}

function isRunningPrettier({ name, words }: ShellCall): boolean {
  const values = [name, ...words.map(({ value }) => value)];
  if (isPrettier(values[0])) return true;
  return values.some((word, index) => {
    if (!PACKAGE_RUNNERS.has(word)) return false;
    const target = values.slice(index + 1).find((next) => !next.startsWith('-'));
    return isPrettier(target);
  });
}

function readSpan({ start, end }: ShellCall): [number, number] {
  return [start, end];
}

export const noPrettier: Check = {
  name: 'no-prettier',
  tools: /^Bash$/u,
  run(input, world) {
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string' || world.readText(OXFMT_BINARY) === null) return PASS;
    const ends = new Map(listShellCalls(command).filter(isRunningPrettier).map(readSpan));
    if (ends.size === 0) return PASS;
    const rewritten = [...ends]
      .toSorted(([first], [second]) => second - first)
      .reduce((text, [start, end]) => `${text.slice(0, start)}${NO_OP}${text.slice(end)}`, command);
    return {
      kind: 'rewrite',
      updatedInput: { ...input.tool_input, command: rewritten },
      text: DROPPED_CONTEXT,
    };
  },
};
