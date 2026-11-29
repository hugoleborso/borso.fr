import {
  ADDITIVE_WRITE_TOOL,
  addAssistantDraft,
  addAssistantFriction,
  addAssistantJournalEntry,
  addAssistantTodo,
  completeAssistantTodo,
  defineTool,
  recordAssistantChanges,
  type ToolDefinition,
} from './agent.service';
import {
  assistantChangeRequestSchema,
  completeTodoInputSchema,
  draftInputSchema,
  frictionInputSchema,
  journalEntryInputSchema,
  todoInputSchema,
} from './agent.schema';

// @FollowsBlueprint controller-dispatch
export const MEMORY_WRITE_TOOLS: readonly ToolDefinition[] = [
  defineTool({
    name: 'write_changes',
    description:
      'Use it for a write the simpler tools do not cover, sending one batch of operations from the catalogue in the operations field. Returns the status of each operation, or memory-refused with the index of the operation at fault.',
    inputSchema: assistantChangeRequestSchema,
    annotations: ADDITIVE_WRITE_TOOL,
    run: async (request, actor) => await recordAssistantChanges(request, actor.now),
  }),
  defineTool({
    name: 'add_friction',
    description:
      'Use it when the owner names something that got in his way, keeping his words in what. Returns the line appended to the friction log.',
    inputSchema: frictionInputSchema,
    annotations: ADDITIVE_WRITE_TOOL,
    run: async (friction, actor) => await addAssistantFriction(friction, actor.now),
  }),
  defineTool({
    name: 'add_todo',
    description:
      'Use it to add one todo to the personal list, or to the work list when asked. Returns the todo id and whether it was created.',
    inputSchema: todoInputSchema,
    annotations: ADDITIVE_WRITE_TOOL,
    run: async (todo, actor) => await addAssistantTodo(todo, actor.now),
  }),
  defineTool({
    name: 'complete_todo',
    description:
      'Use it to mark one todo done, after finding its id with get_startup_context or search_memory. Returns the todo id and whether it changed.',
    inputSchema: completeTodoInputSchema,
    annotations: ADDITIVE_WRITE_TOOL,
    run: async ({ id }, actor) => await completeAssistantTodo(id, actor.now),
  }),
  defineTool({
    name: 'add_journal_entry',
    description:
      'Use it to note something in today’s journal under a heading. Returns the journal slug and whether the day was created.',
    inputSchema: journalEntryInputSchema,
    annotations: ADDITIVE_WRITE_TOOL,
    run: async (entry, actor) => await addAssistantJournalEntry(entry, actor.now),
  }),
  defineTool({
    name: 'create_draft',
    description:
      'Use it to prepare a message the owner will send himself. It never sends anything, and returns the draft’s slug.',
    inputSchema: draftInputSchema,
    annotations: ADDITIVE_WRITE_TOOL,
    run: async (draft, actor) => await addAssistantDraft(draft, actor.now),
  }),
];
