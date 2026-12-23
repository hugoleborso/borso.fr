import { z } from 'zod';
import type { TaskLimit, Vote } from '@domain/competition.types';
import { type Browser, giveAdminRight, signUpAs } from './account-utils';

const voteSchema = z.union([
  z.strictObject({ kind: z.literal('points'), points: z.number() }),
  z.strictObject({ kind: z.literal('refusal') }),
]);
const taskFacts = {
  id: z.guid(),
  title: z.string(),
  detail: z.string().nullable(),
  limit: z.enum(['once', 'daily', 'weekly', 'unlimited']),
  proposedBy: z.strictObject({ memberId: z.string(), pseudo: z.string() }),
  submittedAt: z.iso.datetime(),
};
const openTaskSchema = z.strictObject({
  ...taskFacts,
  status: z.strictObject({ kind: z.literal('voting'), closesAt: z.iso.datetime() }),
  ownVote: voteSchema.nullable(),
});
const closedTaskSchema = z.strictObject({
  ...taskFacts,
  status: z.union([
    z.strictObject({ kind: z.literal('adopted'), points: z.number() }),
    z.strictObject({
      kind: z.literal('discarded'),
      reason: z.enum(['refused', 'no-points-vote']),
    }),
  ]),
  votes: z.array(
    z.strictObject({ adminId: z.string(), adminPseudo: z.string(), vote: voteSchema }),
  ),
});
const taskSchema = z.union([openTaskSchema, closedTaskSchema]);
const taskAnswerSchema = z.strictObject({ task: taskSchema });
const taskListSchema = z.strictObject({ tasks: z.array(taskSchema) });

export type TaskSnapshot = z.infer<typeof taskSchema>;

interface ProposalOverrides {
  readonly title?: string;
  readonly detail?: string;
  readonly limit?: TaskLimit;
}

// @FollowsBlueprint test-fixtures-reading-through-a-schema
export async function readTask(response: Response): Promise<TaskSnapshot> {
  const body: unknown = await response.json();
  return taskAnswerSchema.parse(body).task;
}

export async function readTasks(browser: Browser): Promise<readonly TaskSnapshot[]> {
  const response = await browser.request('GET', '/api/tasks');
  const body: unknown = await response.json();
  return taskListSchema.parse(body).tasks;
}

export async function askProposal(browser: Browser, body: unknown): Promise<Response> {
  return await browser.request('POST', '/api/tasks', body);
}

export async function proposeTask(
  browser: Browser,
  overrides: ProposalOverrides = {},
): Promise<TaskSnapshot> {
  return await readTask(
    await askProposal(browser, { title: 'Détartrer la bouilloire', limit: 'once', ...overrides }),
  );
}

export async function askVote(browser: Browser, taskId: string, vote: unknown): Promise<Response> {
  return await browser.request('PUT', `/api/tasks/${taskId}/vote`, vote);
}

export async function castVote(
  browser: Browser,
  taskId: string,
  vote: Vote,
): Promise<TaskSnapshot> {
  return await readTask(await askVote(browser, taskId, vote));
}

export async function askLimit(browser: Browser, taskId: string, limit: unknown) {
  return await browser.request('PATCH', `/api/tasks/${taskId}/limit`, { limit });
}

export async function signUpAdmin(pseudo: string) {
  const signedUp = await signUpAs(pseudo);
  await giveAdminRight(signedUp.member.id, true);
  return signedUp;
}
