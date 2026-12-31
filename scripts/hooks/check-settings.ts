// @FollowsBlueprint adapter-external-service
import { globSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { listToolNamesTypedIn } from './agent-actions.core.ts';
import { CHECKS_BY_EVENT } from './hook-events.ts';
import {
  describeWorktreeBase,
  listToolsNoMatcherReaches,
  selectForeignHookCommands,
} from './settings-hooks.core.ts';

const SETTINGS_PATH = resolve(import.meta.dirname, '../../.claude/settings.json');
const ACTION_LIST = 'agent-actions.core.ts';
const settings: unknown = JSON.parse(readFileSync(SETTINGS_PATH, 'utf8'));
const foreign = selectForeignHookCommands(settings).map(
  ({ event, command }) => `  ${event}: ${command} is not the one TypeScript entry`,
);
const unreached = listToolsNoMatcherReaches(settings, CHECKS_BY_EVENT).map(
  (pair) => `  ${pair}: a check reads this tool and no matcher of its event lets it through`,
);
const typed = globSync('**/*.core.ts', { cwd: import.meta.dirname })
  .filter((file) => file !== ACTION_LIST)
  .flatMap((file) =>
    listToolNamesTypedIn(readFileSync(join(import.meta.dirname, file), 'utf8')).map(
      (name) =>
        `  scripts/hooks/${file}: types the tool name ${name}. Put it under an action of ${ACTION_LIST}, and declare the action`,
    ),
  );
const problems = [...foreign, ...unreached, ...typed, ...describeWorktreeBase(settings)];
if (problems.length > 0) {
  process.stderr.write(`[hooks-are-typescript] .claude/settings.json:\n${problems.join('\n')}\n`);
  process.exitCode = 1;
}
