// @FollowsBlueprint utils-pure-module
import { type Check, type HookInput, type HookWorld, PASS, refuse } from '../check.core.ts';
import { selectStartDirectory } from '../worked-checkout.core.ts';

const RULE = 'worktree-agent-starts-on-branch';
const WORKFLOW = 'Workflow';

const NAMED_RESET = /`git reset --hard ([^`\s]+)`/u;
const QUOTED_NAME = /(['"`])([\w-]+)\1/gu;
const ISOLATED_CALL = /\bisolation\b/u;
const ISOLATED_AGENT_FILE = /^isolation:\s*['"]?worktree/mu;
const PATH_COLUMN = 3;
const LOCAL_SETTINGS = '.claude/settings.local.json';
const BASE_ON_MAIN = /"baseRef"\s*:\s*"fresh"/u;

function readWorkflowScript(toolInput: Record<string, unknown>, world: HookWorld): string {
  const { script, scriptPath, name } = toolInput;
  const file = scriptPath ?? `${world.projectDirectory}/.claude/workflows/${String(name)}.js`;
  return String(script ?? world.readText(String(file)));
}

function hasIsolatedAgent(source: string, world: HookWorld, seen: ReadonlySet<string>): boolean {
  if (ISOLATED_CALL.test(source)) return true;
  const names = [...source.matchAll(QUOTED_NAME)].map((match) => String(match[2]));
  const isNamed = names.some((name) =>
    ISOLATED_AGENT_FILE.test(
      String(world.readText(`${world.projectDirectory}/.claude/agents/${name}.md`)),
    ),
  );
  if (isNamed) return true;
  const known = new Set([...seen, ...names]);
  return names.some((name) => {
    if (seen.has(name)) return false;
    const called = world.readText(`${world.projectDirectory}/.claude/workflows/${name}.js`);
    return called !== null && hasIsolatedAgent(called, world, known);
  });
}

function readIsolatedBrief(input: HookInput, world: HookWorld): string | null {
  const toolInput = input.tool_input ?? {};
  if (input.tool_name === WORKFLOW) {
    const script = readWorkflowScript(toolInput, world);
    return hasIsolatedAgent(script, world, new Set()) ? JSON.stringify(toolInput) : null;
  }
  const { prompt, isolation } = toolInput;
  return typeof prompt === 'string' && isolation === 'worktree' ? prompt : null;
}

function listUnseenChanges(brief: string, input: HookInput, world: HookWorld): string[] {
  const directory = selectStartDirectory(input, world);
  const git = (...args: string[]) => world.run('git', ['-C', directory, ...args]).stdout;
  const target = input.tool_name === WORKFLOW ? undefined : NAMED_RESET.exec(brief)?.[1];
  const readCommit = (name: string) => git('rev-parse', '--verify', '-q', `${name}^{commit}`);
  if (target !== undefined && readCommit(target) !== readCommit('HEAD')) return [];
  return git('status', '--porcelain')
    .split('\n')
    .filter((line) => line !== '')
    .filter((line) => !line.includes(' docs/kaizen/') || brief.includes(line.slice(PATH_COLUMN)));
}

export const worktreeAgentStartsOnBranch: Check = {
  name: RULE,
  tools: /^(Agent|Task|Workflow)$/u,
  run: (input, world) => {
    const brief = readIsolatedBrief(input, world);
    if (brief === null) return PASS;
    if (BASE_ON_MAIN.test(String(world.readText(`${world.projectDirectory}/${LOCAL_SETTINGS}`)))) {
      return refuse(RULE, 'local settings open worktrees on origin/main', [
        `${LOCAL_SETTINGS} sets worktree.baseRef to "fresh", which wins over .claude/settings.json and opens the agent's worktree on origin/main. Remove that key.`,
      ]);
    }
    const unseen = listUnseenChanges(brief, input, world);
    if (unseen.length === 0) return PASS;
    return refuse(RULE, 'a worktree agent would start without uncommitted changes', [
      "The agent's worktree opens on this session's last commit and cannot see these changes. Commit them first:",
      ...unseen,
    ]);
  },
};
