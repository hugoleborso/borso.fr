import { beforeEach, describe, expect, it } from 'vitest';
import { Browser, signUpAs } from '../../../test/account-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { ToolCaller } from '../../../test/mcp-utils';
import { createAppWithLocalPhotos } from '../../../test/photo-utils';
import { seedMonth } from '../__test/test-seed.service';

const RUNNING_MONTH = '2027-01-17T12:00:00+01:00';
const TOOL_LIST_CHARACTERS_MAX = 7_000;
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
      ['vote_on_task', { task: 'Faire vérifier sa vue', points: 30 }],
    ],
  },
];

async function connectToSeededMonth(): Promise<ToolCaller> {
  createAppWithLocalPhotos();
  const { password } = await seedMonth(new Date(RUNNING_MONTH));
  const browser = new Browser();
  await browser.request('POST', '/api/accounts/sign-in', { pseudo: 'Perceuse', password });
  return await ToolCaller.connect(browser, RUNNING_MONTH);
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('what the tools cost a conversation', () => {
  it('keeps the list read before any call within its budget', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const assistant = await ToolCaller.connect(browser, RUNNING_MONTH);
    const { tools } = await assistant.client.listTools();
    expect(JSON.stringify(tools).length).toBeLessThanOrEqual(TOOL_LIST_CHARACTERS_MAX);
  });

  it('answers each usual request within its characters', async () => {
    const assistant = await connectToSeededMonth();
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
