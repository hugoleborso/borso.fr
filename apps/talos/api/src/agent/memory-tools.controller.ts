import { z } from 'zod';
import {
  composeMemoryContext,
  defineTool,
  READ_ONLY_TOOL,
  type ToolDefinition,
  listSkills,
  readActivation,
  readFrictionLog,
  readMemoryDocument,
  readMemoryPage,
  readMemoryState,
  readSkill,
  runMemoryQuery,
  searchAgentMemory,
} from './agent.service';
import {
  contextQuerySchema,
  searchToolInputSchema,
  skillInputSchema,
  slugQuerySchema,
  sqlBodySchema,
  stateQuerySchema,
} from './agent.schema';

// @FollowsBlueprint controller-dispatch
export const MEMORY_READ_TOOLS: readonly ToolDefinition[] = [
  defineTool({
    name: 'activate_talos',
    description:
      'Call this first when the user says « Active Talos ». Returns the voice rules, the house rules and the current situation of the memory.',
    inputSchema: z.object({}),
    annotations: READ_ONLY_TOOL,
    run: async (_input, actor) => await readActivation(actor.now),
  }),
  defineTool({
    name: 'get_startup_context',
    description:
      'Use it to learn the current situation of the memory, passing a budget near 20000 bytes in voice. Returns the startup context as markdown: preferences, focus, todos, commitments and recent events.',
    inputSchema: contextQuerySchema,
    annotations: READ_ONLY_TOOL,
    run: async ({ budget }, actor) => ({
      markdown: await composeMemoryContext(budget, actor.now),
    }),
  }),
  defineTool({
    name: 'read_page',
    description:
      'Use it to read one memory page, such as a person or a project, by its slug. Returns the page rendered as markdown with its record.',
    inputSchema: slugQuerySchema,
    annotations: READ_ONLY_TOOL,
    run: async ({ slug }) => await readMemoryPage(slug),
  }),
  defineTool({
    name: 'search_memory',
    description:
      'Use it to find entities, facts, commitments, journal entries and documents by words. Returns the ranked hits with their slugs.',
    inputSchema: searchToolInputSchema,
    annotations: READ_ONLY_TOOL,
    run: async ({ query, limit }) => await searchAgentMemory(query, limit),
  }),
  defineTool({
    name: 'query_memory_sql',
    description:
      'Use it for a question the other tools cannot answer, with one read-only SQL query over the memory tables. Returns the columns and the rows.',
    inputSchema: sqlBodySchema,
    annotations: READ_ONLY_TOOL,
    run: async ({ query }) => await runMemoryQuery(query),
  }),
  defineTool({
    name: 'read_document',
    description:
      'Use it to read one memory document, such as a preference or a state file, by its slug. Returns its content and content type.',
    inputSchema: slugQuerySchema,
    annotations: READ_ONLY_TOOL,
    run: async ({ slug }) => await readMemoryDocument(slug),
  }),
  defineTool({
    name: 'read_state',
    description:
      'Use it to read one state value by its key, such as mcp-runs.<id>. Returns the key and its JSON value.',
    inputSchema: stateQuerySchema,
    annotations: READ_ONLY_TOOL,
    run: async ({ key }) => await readMemoryState(key),
  }),
  defineTool({
    name: 'list_skills',
    description:
      'Use it to see which skills Talos can follow before loading one. Returns each skill name with its one-line description.',
    inputSchema: z.object({}),
    annotations: READ_ONLY_TOOL,
    run: async () => ({ items: await listSkills() }),
  }),
  defineTool({
    name: 'get_skill',
    description:
      'Use it to load one skill by the name list_skills gave, when the task needs it. Returns the skill as markdown.',
    inputSchema: skillInputSchema,
    annotations: READ_ONLY_TOOL,
    run: async ({ name }) => await readSkill(name),
  }),
  defineTool({
    name: 'list_frictions',
    description:
      'Use it to read the friction log before adding to it or when asked what went wrong. Returns the log as markdown, empty when nothing was logged.',
    inputSchema: z.object({}),
    annotations: READ_ONLY_TOOL,
    run: async () => await readFrictionLog(),
  }),
];
