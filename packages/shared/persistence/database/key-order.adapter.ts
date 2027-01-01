import { is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { findOpenWideEvent } from '../../observability/wide-event.adapter';
import type { PooledClient, TransactionStatement } from './conflict-abort.core';
import {
  addAnsweredStatement,
  addWork,
  assertKeyTakenFirst,
  type KeyOrder,
  NOTHING_SENT,
  readAnswer,
  readStatement,
  type UniqueKeys,
} from './key-order.core';

interface Sends {
  order: KeyOrder;
  countedOutsideWrites: number;
}

type FindSends = () => Sends;
type Work = (transaction: OpenTransaction) => Promise<unknown>;
type OptionsThenWork = readonly (string | Work)[];

interface OpenTransaction {
  readonly unsafe: (...statement: never[]) => TransactionStatement<unknown, unknown>;
  readonly savepoint: (...optionsThenWork: OptionsThenWork) => Promise<unknown>;
}

interface Judge {
  readonly findSends: FindSends;
  readonly uniqueKeys: UniqueKeys;
}

const sendsByWideEvent = new WeakMap<object, Sends>();

function openSends(): Sends {
  return { order: NOTHING_SENT, countedOutsideWrites: 0 };
}

function findSendsOfWideEvent(): Sends {
  const wideEvent = findOpenWideEvent();
  if (wideEvent === undefined) return openSends();
  const sends = sendsByWideEvent.get(wideEvent) ?? openSends();
  sendsByWideEvent.set(wideEvent, sends);
  return sends;
}

function findSendsUpToNow(findSends: FindSends): Sends {
  const sends = findSends();
  const outsideWrites = findOpenWideEvent()?.outsideWrites ?? [];
  sends.order = outsideWrites.slice(sends.countedOutsideWrites).reduce(addWork, sends.order);
  sends.countedOutsideWrites = outsideWrites.length;
  return sends;
}

async function judgeStatement<Answer>(
  [text, parameters]: readonly unknown[],
  start: () => PromiseLike<Answer>,
  { findSends, uniqueKeys }: Judge,
): Promise<Answer> {
  const sends = findSendsUpToNow(findSends);
  const statement = readStatement(String(text), parameters);
  assertKeyTakenFirst(sends.order, statement, uniqueKeys);
  const answer = await start();
  sends.order = addAnsweredStatement(sends.order, statement, readAnswer(answer), uniqueKeys);
  return answer;
}

function judgingOnceAwaited<Answer>(
  sent: readonly unknown[],
  start: () => PromiseLike<Answer>,
  judge: Judge,
): PromiseLike<Answer> {
  return {
    // eslint-disable-next-line unicorn/no-thenable -- a postgres.js statement starts once it is awaited, and Drizzle awaits it or its values(), so the judged one must be a lazy thenable too
    then: (onFulfilled, onRejected) =>
      judgeStatement(sent, start, judge).then(onFulfilled, onRejected),
  };
}

async function judgeTransaction(
  run: (...optionsThenWork: OptionsThenWork) => Promise<unknown>,
  optionsThenWork: OptionsThenWork,
  { findSends, uniqueKeys }: Judge,
): Promise<unknown> {
  const outside = findSendsUpToNow(findSends);
  let attempt = outside;
  const answer = await run(
    ...optionsThenWork.map((given) =>
      typeof given === 'function'
        ? async (transaction: OpenTransaction) => {
            const sends = { ...outside };
            attempt = sends;
            return await given(
              judgingTransaction(transaction, { findSends: () => sends, uniqueKeys }),
            );
          }
        : given,
    ),
  );
  Object.assign(outside, attempt);
  return answer;
}

function judgingTransaction(transaction: OpenTransaction, judge: Judge): OpenTransaction {
  return {
    unsafe: (...sent) => {
      const started = transaction.unsafe(...sent);
      return Object.assign(
        judgingOnceAwaited(sent, () => started, judge),
        {
          values: () => judgingOnceAwaited(sent, () => started.values(), judge),
          cancel: () => {
            started.cancel();
          },
        },
      );
    },
    savepoint: async (...optionsThenWork) =>
      await judgeTransaction(transaction.savepoint, optionsThenWork, judge),
  };
}

export function buildUniqueKeys(schema: Readonly<Record<string, unknown>>): UniqueKeys {
  const tables = Object.values(schema).filter((value) => is(value, PgTable));
  return new Map(
    tables
      .map(getTableConfig)
      .map((table) => [
        table.name,
        [
          ...table.columns
            .filter(({ primary, isUnique }) => primary || isUnique)
            .map((key) => [key]),
          ...[...table.primaryKeys, ...table.uniqueConstraints].map(({ columns }) => columns),
          ...table.indexes
            .filter(({ config }) => config.unique)
            .map(({ config }) => config.columns),
        ].map((key) => key.map((column) => ('name' in column ? String(column.name) : ''))),
      ]),
  );
}

// @FollowsBlueprint adapter-external-service
export function takingKeysFirst<Client extends PooledClient>(
  client: Client,
  uniqueKeys: UniqueKeys,
): Client {
  const judge = { findSends: findSendsOfWideEvent, uniqueKeys };
  return new Proxy(client, {
    get(target, property): unknown {
      if (property === 'unsafe') {
        return (...sent: Parameters<Client['unsafe']>) => {
          const started = target.unsafe(...sent);
          return Object.assign(
            judgingOnceAwaited(sent, () => started, judge),
            {
              values: async () => await judgeStatement(sent, () => started.values(), judge),
            },
          );
        };
      }
      if (property === 'begin') {
        return async (...optionsThenWork: OptionsThenWork) =>
          await judgeTransaction(
            async (...given): Promise<unknown> => await Reflect.apply(target.begin, target, given),
            optionsThenWork,
            judge,
          );
      }
      return Reflect.get(target, property);
    },
  });
}
