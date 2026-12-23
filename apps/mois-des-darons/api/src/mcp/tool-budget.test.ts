import { beforeEach, describe, expect, it } from 'vitest';
import type { TaskLimit } from '@domain/competition.types';
import { signUpAs } from '../../../test/account-utils';
import {
  adoptTask,
  castVote,
  declareSuccess,
  proposeTask,
  signUpAdmin,
} from '../../../test/competition-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { ToolCaller } from '../../../test/mcp-utils';

const LATE_JANUARY = '2027-01-30T18:00:00+01:00';
const TOOL_LIST_CHARACTERS_MAX = 7_000;
const ADOPTED_TASKS: readonly (readonly [title: string, limit: TaskLimit])[] = [
  ['Prendre rendez-vous chez le dentiste', 'once'],
  ['Se coucher avant 23 heures', 'daily'],
  ['Faire les courses de la semaine', 'weekly'],
  ['Trier les papiers de la voiture', 'once'],
  ['Cuisiner un vrai repas', 'daily'],
  ['Détartrer la bouilloire', 'once'],
  ['Comparer les contrats du gaz', 'once'],
  ['Changer les draps', 'weekly'],
];
const TASKS_AT_THE_VOTE = ['Purger les radiateurs', 'Vider la boîte mail', 'Réparer le robinet'];
const IDEAS = ['Faire réviser la chaudière', 'Ranger la cave', 'Préparer les déjeuners du lundi'];

interface UsualRequest {
  readonly request: string;
  readonly charactersMax: number;
  readonly calls: readonly (readonly [tool: string, input: Record<string, unknown>])[];
}

const USUAL_REQUESTS: readonly UsualRequest[] = [
  {
    request: 'propose these three ideas',
    charactersMax: 600,
    calls: IDEAS.map((title) => ['propose_task', { title, limit: 'once' }]),
  },
  {
    request: 'what can I still do today',
    charactersMax: 2_500,
    calls: [['list_tasks', { status: 'adopted' }]],
  },
  {
    request: 'I did the dentist',
    charactersMax: 200,
    calls: [['declare_success', { task: 'Prendre rendez-vous chez le dentiste' }]],
  },
  { request: 'who is winning', charactersMax: 1_500, calls: [['get_standings', {}]] },
  {
    request: 'what waits for my vote, give 30 to the first',
    charactersMax: 1_500,
    calls: [
      ['list_tasks', { status: 'voting' }],
      ['vote_on_task', { task: TASKS_AT_THE_VOTE[0], points: 30 }],
    ],
  },
];

async function seedMonth(): Promise<ToolCaller> {
  const first = await signUpAdmin('Mamie Gâteau');
  const second = await signUpAdmin('Tonton Bricole');
  const friends = [first, second];
  for (const pseudo of ['Papa Poule', 'Cousin Tournevis', 'Oncle Perceuse', 'Papi Jardin']) {
    friends.push(await signUpAs(pseudo));
  }
  const taskIds: string[] = [];
  for (const [title, limit] of ADOPTED_TASKS) {
    const task = await adoptTask(first.browser, 25, { title, limit });
    await second.browser.moveClock('2026-12-28T10:00:00+01:00');
    await castVote(second.browser, task.id, { kind: 'points', points: 40 });
    taskIds.push(task.id);
  }
  for (const [index, { browser }] of friends.entries()) {
    await browser.moveClock(LATE_JANUARY);
    for (const taskId of taskIds.slice(1, index + 2)) await declareSuccess(browser, taskId);
  }
  for (const title of TASKS_AT_THE_VOTE) await proposeTask(first.browser, { title });
  return await ToolCaller.connect(second.browser, LATE_JANUARY);
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('what the tools cost a conversation', () => {
  it('keeps the list read before any call within its budget', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const assistant = await ToolCaller.connect(browser, LATE_JANUARY);
    const { tools } = await assistant.client.listTools();
    expect(JSON.stringify(tools).length).toBeLessThanOrEqual(TOOL_LIST_CHARACTERS_MAX);
  });

  it('answers each usual request within its characters', async () => {
    const assistant = await seedMonth();
    const overBudget: string[] = [];
    for (const { request, charactersMax, calls } of USUAL_REQUESTS) {
      let characters = 0;
      for (const [tool, input] of calls) {
        const reply = await assistant.call(tool, input);
        expect(reply.isError).toBe(false);
        characters += reply.text.length;
      }
      if (characters > charactersMax) overBudget.push(`${request}: ${characters}`);
    }
    expect(overBudget).toEqual([]);
  });
});
