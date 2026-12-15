// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';
import { listShellCalls } from '../shell-command.core.ts';

const RULE = 'no-test-double-dash';
const TEST_SCRIPT = /^test(:[a-z0-9-]+)?$/u;

function isPassingDoubleDashToTest(args: readonly string[]): boolean {
  return args.some(
    (word, index) =>
      word === 'run' &&
      // Stryker disable next-line StringLiteral: equivalent mutant, the fallback stands in only past the last word, where any text but a test script name answers false alike
      TEST_SCRIPT.test(args[index + 1] ?? '') &&
      args[index + 2] === '--',
  );
}

export const noTestDoubleDash: Check = {
  name: RULE,
  tools: /^Bash$/u,
  run(input) {
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string') return PASS;
    const commands = listShellCalls(command);
    if (
      !commands.some(
        ({ name, words }) =>
          name === 'pnpm' && isPassingDoubleDashToTest(words.map(({ value }) => value)),
      )
    )
      return PASS;
    return refuse(RULE, 'passed -- to a pnpm test script, which makes Vitest run every file', [
      'pnpm passes the -- on to Vitest, which then drops your file filter and runs every file.',
      'Drop the --:',
      '  pnpm --filter <pkg> run test:e2e <files>',
      'Or, outside back-e2e, whose setup needs the DATABASE_URL the script exports, call Vitest:',
      '  pnpm exec vitest run --project <name> <files>',
    ]);
  },
};
