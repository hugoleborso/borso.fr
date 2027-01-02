import {
  changeTaskLimitForTool,
  defineTool,
  deleteTaskForTool,
  listTasksForTool,
  proposeTaskForTool,
  runVoteTool,
} from './task-tool.service';
import {
  taskLimitToolInputSchema,
  taskListToolInputSchema,
  taskProposalSchema,
  taskReferenceToolInputSchema,
  taskVoteToolInputSchema,
} from './tasks.schema';

const VOTE_ROUTE = 'PUT /api/tasks/:id/vote';

// @FollowsBlueprint controller-dispatch
export const TASK_TOOLS = [
  defineTool({
    name: 'list_tasks',
    audience: 'member',
    description:
      'List the tasks, newest first, optionally of one `status`. `adopted` tasks have their points, the votes by pseudo, and `isDoneForNow` when the member reached the limit. `voting` tasks show only the own vote of the member. Only tasks sharing a title have an `id`.',
    route: 'GET /api/tasks',
    inputSchema: taskListToolInputSchema,
    run: async ({ status }, actor) => await listTasksForTool(status, actor),
  }),
  defineTool({
    name: 'propose_task',
    audience: 'member',
    description:
      'Propose one task, with a short title in French. Read `list_tasks` first: if one means the same, ask the member before proposing. `limit` is how often a member may score it. Admins are alerted, and the vote closes 24 hours after the first points, or on 1 January 2027 when they came before it. It cannot be edited, only deleted before the vote closes. Call once per idea.',
    route: 'POST /api/tasks',
    inputSchema: taskProposalSchema,
    run: async (proposal, actor) => await proposeTaskForTool(proposal, actor),
  }),
  defineTool({
    name: 'delete_task',
    audience: 'member',
    description:
      'Delete a task (its id or exact title) the member proposed, while its vote is open. It is gone for good with its votes, so confirm with the user first.',
    route: 'DELETE /api/tasks/:id',
    inputSchema: taskReferenceToolInputSchema,
    run: async ({ task }, actor) => await deleteTaskForTool(task, actor),
  }),
  defineTool({
    name: 'vote_on_task',
    audience: 'admin',
    description:
      'Admins only. Vote the points of a task (its id or exact title) while its vote is open. Replaces the previous vote of the member.',
    route: VOTE_ROUTE,
    inputSchema: taskVoteToolInputSchema,
    run: runVoteTool(({ points }) => ({ kind: 'points', points })),
  }),
  defineTool({
    name: 'refuse_task',
    audience: 'admin',
    description:
      'Admins only. Vote to refuse a task (its id or exact title). A second refusal discards it at once and for good, so confirm with the user first.',
    route: VOTE_ROUTE,
    inputSchema: taskReferenceToolInputSchema,
    run: runVoteTool(() => ({ kind: 'refusal' })),
  }),
  defineTool({
    name: 'set_task_limit',
    audience: 'admin',
    description:
      'Admins only. Correct how often a member may score a task (its id or exact title). Past successes stay.',
    route: 'PATCH /api/tasks/:id/limit',
    inputSchema: taskLimitToolInputSchema,
    run: async ({ task, ...change }, actor) => await changeTaskLimitForTool(task, change, actor),
  }),
];
