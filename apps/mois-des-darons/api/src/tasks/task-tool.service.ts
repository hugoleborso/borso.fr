import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import type { TaskLimit, TaskStatus, Vote } from '@domain/competition.types';
import { listSuccesses } from '../successes/successes.service';
import {
  confirmProposal,
  pickTaskId,
  projectTaskForTool,
  projectTasksForTool,
} from './task-tool.core';
import type { TaskReading } from './task-view.core';
import type { TaskProposal } from './tasks.schema';
import { changeTaskLimit, deleteTask, getTask, listTasks, proposeTask } from './tasks.service';
import { castVote } from './votes.service';

export { defineTool } from '../mcp/mcp.service';

// @FollowsBlueprint service-read-model
export async function listTasksForTool(
  status: TaskStatus['kind'] | undefined,
  reading: TaskReading,
) {
  const [tasks, successes] = await Promise.all([listTasks(reading), listSuccesses(reading)]);
  const listed = projectTasksForTool(tasks, successes, status, reading);
  addWideEventFields({
    'task.status_filter': status ?? 'any',
    'task.returned': listed.length,
  });
  return { tasks: listed };
}

export async function proposeTaskForTool(proposal: TaskProposal, reading: TaskReading) {
  return confirmProposal(await proposeTask(proposal, reading));
}

export async function deleteTaskForTool(taskReference: string, reading: TaskReading) {
  const taskId = pickTaskId(await listTasks(reading), taskReference);
  await deleteTask(taskId, reading);
  return { deletedId: taskId };
}

async function castVoteForTool(taskReference: string, vote: Vote, reading: TaskReading) {
  const taskId = pickTaskId(await listTasks(reading), taskReference);
  return projectTaskForTool(await castVote(taskId, vote, reading));
}

export function runVoteTool<Input extends { readonly task: string }>(
  readVote: (input: Input) => Vote,
) {
  return async (input: Input, reading: TaskReading) =>
    await castVoteForTool(input.task, readVote(input), reading);
}

export async function changeTaskLimitForTool(
  taskReference: string,
  limit: TaskLimit,
  reading: TaskReading,
) {
  const tasks = await listTasks(reading);
  const task = await getTask(pickTaskId(tasks, taskReference), reading);
  const change = { limit, seen: { limit: task.limit } };
  return projectTaskForTool(await changeTaskLimit(task.id, change, reading));
}
