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
  status: z.strictObject({ kind: z.literal('voting'), closesAt: z.iso.datetime().nullable() }),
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
const successSchema = z.strictObject({
  id: z.guid(),
  task: z.strictObject({ id: z.guid(), title: z.string() }),
  declaredBy: z.strictObject({
    memberId: z.string(),
    pseudo: z.string(),
    photoVersion: z.string().nullable(),
  }),
  declaredAt: z.iso.datetime(),
  points: z.number(),
  proof: z.enum(['none', 'visible', 'admins-only']),
  isProofAdminsOnly: z.boolean(),
  isRefused: z.boolean(),
  refusalReason: z.string().optional(),
});
const successAnswerSchema = z.strictObject({ success: successSchema });
const successListSchema = z.strictObject({ successes: z.array(successSchema) });
const calendarDaySchema = z.iso.date();
const recordFacts = {
  holder: z.strictObject({ id: z.string(), name: z.string() }),
  value: z.number(),
  sharedWith: z.number(),
};
const standingsSchema = z.strictObject({
  ranking: z.array(
    z.strictObject({
      rank: z.number(),
      memberId: z.string(),
      pseudo: z.string(),
      photoVersion: z.string().nullable(),
      points: z.number(),
      goalPoints: z.number().nullable(),
    }),
  ),
  waiting: z.array(
    z.strictObject({
      memberId: z.string(),
      pseudo: z.string(),
      photoVersion: z.string().nullable(),
      goalPoints: z.number(),
    }),
  ),
  race: z.strictObject({
    days: z.array(calendarDaySchema),
    lines: z.array(
      z.strictObject({
        memberId: z.string(),
        pseudo: z.string(),
        cumulativePoints: z.array(z.number()),
      }),
    ),
  }),
  days: z.array(
    z.strictObject({
      dayKey: calendarDaySchema,
      points: z.number(),
      successes: z.array(
        z.strictObject({
          memberId: z.string(),
          pseudo: z.string(),
          taskTitle: z.string(),
          points: z.number(),
        }),
      ),
    }),
  ),
  records: z.array(
    z.union([
      z.strictObject({
        kind: z.enum([
          'most-done-task',
          'rarest-task',
          'best-ratio-task',
          'longest-streak',
          'most-varied-member',
        ]),
        ...recordFacts,
      }),
      z.strictObject({
        kind: z.literal('biggest-day'),
        ...recordFacts,
        day: calendarDaySchema,
      }),
    ]),
  ),
});
const taskAnswerSchema = z.strictObject({ task: taskSchema });
const taskListSchema = z.strictObject({ tasks: z.array(taskSchema) });

export type TaskSnapshot = z.infer<typeof taskSchema>;
export type SuccessSnapshot = z.infer<typeof successSchema>;

const VOTED_AT = '2026-12-28T10:00:00+01:00';

interface ProposalOverrides {
  readonly title?: string;
  readonly detail?: string;
  readonly limit?: TaskLimit;
}

interface DeclarationOverrides {
  readonly proofKey?: string;
  readonly isProofAdminsOnly?: boolean;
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

export async function askTaskDeletion(browser: Browser, taskId: string): Promise<Response> {
  return await browser.request('DELETE', `/api/tasks/${taskId}`);
}

export async function askLimit(
  browser: Browser,
  taskId: string,
  limit: unknown,
  seenLimit: unknown = 'once',
) {
  return await browser.request('PATCH', `/api/tasks/${taskId}/limit`, {
    limit,
    seen: { limit: seenLimit },
  });
}

export async function signUpAdmin(pseudo: string) {
  const signedUp = await signUpAs(pseudo);
  await giveAdminRight(signedUp.member.id, true);
  return signedUp;
}

export async function adoptTask(
  admin: Browser,
  points: number,
  overrides: ProposalOverrides = {},
): Promise<TaskSnapshot> {
  await admin.moveClock(VOTED_AT);
  const task = await proposeTask(admin, overrides);
  return await castVote(admin, task.id, { kind: 'points', points });
}

export async function askDeclaration(
  browser: Browser,
  taskId: string,
  overrides: DeclarationOverrides = {},
): Promise<Response> {
  return await browser.request('POST', '/api/successes', {
    taskId,
    isProofAdminsOnly: false,
    ...overrides,
  });
}

export async function readSuccess(response: Response): Promise<SuccessSnapshot> {
  const body: unknown = await response.json();
  return successAnswerSchema.parse(body).success;
}

export async function readSuccesses(browser: Browser): Promise<readonly SuccessSnapshot[]> {
  const response = await browser.request('GET', '/api/successes');
  const body: unknown = await response.json();
  return successListSchema.parse(body).successes;
}

export async function declareSuccess(
  browser: Browser,
  taskId: string,
  overrides: DeclarationOverrides = {},
): Promise<SuccessSnapshot> {
  return await readSuccess(await askDeclaration(browser, taskId, overrides));
}

export async function askRefusal(
  browser: Browser,
  successId: string,
  reason: string,
): Promise<Response> {
  return await browser.request('POST', `/api/successes/${successId}/refusal`, { reason });
}

export async function readStandings(browser: Browser) {
  const response = await browser.request('GET', '/api/standings');
  const body: unknown = await response.json();
  return standingsSchema.parse(body);
}
