import { z } from 'zod';
import {
  CONTEXT_SECTION_TOOL,
  DOCUMENT_TOOL,
  SKILLS_TOOL,
  defineTool,
  READ_ONLY_TOOL,
  type ToolDefinition,
  listSkills,
  readActivation,
  readContextSection,
  readFrictionLog,
  readMemoryDocument,
  readMemoryPage,
  readMemoryState,
  readSkill,
  runMemoryQuery,
  searchAgentMemory,
} from './agent.service';
import {
  contextSectionInputSchema,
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
      'Call this first when the user says « Active Talos ». Returns the voice rules, the closest people in one line each, and what you can load on demand with the tool to call for each.',
    inputSchema: z.object({}),
    annotations: READ_ONLY_TOOL,
    run: async () => await readActivation(),
  }),
  defineTool({
    name: CONTEXT_SECTION_TOOL,
    description:
      'Use it to load one part of the current situation only when the conversation needs it: focus, personal_todos, work_todos, open_commitments, week, sources or recent_events. Returns that section as markdown, todos with their ids.',
    inputSchema: contextSectionInputSchema,
    annotations: READ_ONLY_TOOL,
    run: async ({ section }) => await readContextSection(section),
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
    name: DOCUMENT_TOOL,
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
    name: SKILLS_TOOL,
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
