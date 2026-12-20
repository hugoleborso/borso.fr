// @FollowsBlueprint utils-pure-module
import { posix } from 'node:path';
import {
  type Check,
  type HookWorld,
  PASS,
  refuse,
  type Verdict,
  readGitPath,
} from '../check.core.ts';
import { listShellCalls } from '../shell-command.core.ts';

const RULE = 'subagent-no-staging';
const STAGING_VERBS: ReadonlySet<string | undefined> = new Set(['add', 'mv', 'rm', 'commit']);
const HELP_FLAGS: ReadonlySet<string | undefined> = new Set(['-h', '--help']);
const PRIVATE_INDEX = /^GIT_INDEX_FILE=./u;

function listStagingDirectories(command: string, start: string): string[] {
  let directory = start;
  const found: string[] = [];
  for (const { name, words } of listShellCalls(command)) {
    const values = words.map((word) => word.value);
    if (name === 'cd' && words[0]?.isExpanded === false) {
      directory = posix.resolve(directory, words[0].value);
    }
    if (name === 'export' && values.some((value) => PRIVATE_INDEX.test(value))) return found;
    const explicit = values[0] === '-C' ? values[1] : undefined;
    const [verb, flag] = explicit === undefined ? values : values.slice(2);
    if (name === 'git' && STAGING_VERBS.has(verb) && !HELP_FLAGS.has(flag)) {
      found.push(posix.resolve(directory, explicit ?? directory));
    }
  }
  return found;
}

function findExistingAncestor(world: HookWorld, directory: string): string {
  let target = directory;
  while (target !== '/' && world.run('test', ['-d', target]).status !== 0) {
    target = posix.dirname(target);
  }
  return target;
}

export const subagentNoStaging: Check = {
  name: RULE,
  tools: /^Bash$/u,
  run(input, world): Verdict {
    if (!input.agent_id) return PASS;
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string') return PASS;
    const targets = listStagingDirectories(command, input.cwd || world.projectDirectory);
    if (targets.length === 0) return PASS;
    const sharedIndexDirectory = readGitPath(world, world.projectDirectory, '--git-common-dir');
    const isShared = targets.some(
      (target) =>
        sharedIndexDirectory !== '' &&
        readGitPath(world, findExistingAncestor(world, target), '--git-dir') ===
          sharedIndexDirectory,
    );
    if (!isShared) return PASS;
    return refuse(RULE, 'a subagent ran a git command that writes the shared index', [
      "A subagent shares this checkout's index with every other agent, and the main session commits.",
      'Change the working tree only, and name the paths in your report:',
      '  git mv a b  ->  mv a b       git rm a  ->  rm a       git add, git commit  ->  nothing',
    ]);
  },
};
