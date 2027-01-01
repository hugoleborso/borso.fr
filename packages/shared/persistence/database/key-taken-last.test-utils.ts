import { type SQL, sql } from 'drizzle-orm';

interface SendWithKeyLast {
  readonly database: { readonly execute: (statement: SQL) => PromiseLike<readonly unknown[]> };
  readonly runInWideEvent: (
    fields: Readonly<Record<string, string>>,
    send: () => Promise<void>,
  ) => Promise<void>;
  readonly work: () => Promise<unknown>;
}

const KEY = 'a key sent twice';

// @FollowsBlueprint test-database-isolation
export async function sendWithKeyLast(send: SendWithKeyLast): Promise<void> {
  const { database, runInWideEvent, work } = send;
  await database.execute(sql`create table planted_receipt (key text primary key)`);
  try {
    await runInWideEvent({ 'event.kind': 'http' }, async () => {
      const stored = await database.execute(
        sql`select key from planted_receipt where key = ${KEY}`,
      );
      if (stored.length > 0) return;
      await work();
      await database.execute(sql`insert into planted_receipt (key) values (${KEY})`);
    });
  } finally {
    await database.execute(sql`drop table planted_receipt`);
  }
}
