import { readFileSync } from 'node:fs';
import { buildTestContext, requestJson, TEST_SECRETS } from './app-utils';

const SEED_PATH = new URL('./memory-seed.json', import.meta.url);
const AGENT_HEADERS = { authorization: `Bearer ${TEST_SECRETS['agent-token-mac'] ?? ''}` };

export const MEMORY_SEED: unknown = JSON.parse(readFileSync(SEED_PATH, 'utf8'));

// @FollowsBlueprint test-fixtures-object-mother
export async function writeMemory(operations: unknown, idempotencyKey: string): Promise<void> {
  const { app } = buildTestContext();
  const response = await requestJson(app, '/api/agent/changes', {
    method: 'POST',
    headers: AGENT_HEADERS,
    body: { idempotencyKey, actor: 'import', operations },
  });
  if (response.status !== 200) throw new Error(`seed refused: ${await response.text()}`);
}

export async function seedMemoryInDatabase(): Promise<void> {
  await writeMemory(MEMORY_SEED, 'seed');
}

interface StoredEvent {
  readonly id: string;
  readonly actor: string;
  readonly operation: string;
  readonly occurredAt: string;
}

interface ExportedTables {
  readonly memory_event: StoredEvent[];
  readonly memory_state: { key: string }[];
}

async function exportTables(): Promise<ExportedTables> {
  const { app } = buildTestContext();
  const response = await requestJson(app, '/api/agent/export', { headers: AGENT_HEADERS });
  const exported: { tables: ExportedTables } = await response.json();
  return exported.tables;
}

export async function readMemoryEvents(): Promise<ExportedTables['memory_event']> {
  return (await exportTables()).memory_event.toSorted((left, right) =>
    `${left.occurredAt} ${left.id}`.localeCompare(`${right.occurredAt} ${right.id}`),
  );
}

export async function readStateKeys(): Promise<string[]> {
  return (await exportTables()).memory_state.map((state) => state.key);
}
