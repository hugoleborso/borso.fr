/**
 * @vitest-environment node
 */

import postgres from 'postgres';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDatabaseReader } from './database-reader.client';

const NOWHERE = 'postgres://nobody@127.0.0.1:1/nothing';
const CARRIES_THE_RETRY_OR_SENDS_NOTHING = ['begin', 'end', 'options', 'unsafe'];

// @FollowsBlueprint test-pure-unit
describe('the client a database hands out', () => {
  beforeEach(() => {
    vi.stubEnv('DSQL_ENDPOINT', '');
    vi.stubEnv('DATABASE_URL', NOWHERE);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('holds no other way postgres.js offers to send a statement', () => {
    const { $client } = buildDatabaseReader({}).getDatabase();
    const offered = Object.keys(postgres(NOWHERE));

    expect(offered).toEqual(expect.arrayContaining(['file', 'reserve', 'listen', 'notify']));
    expect(offered.filter((name) => Reflect.get($client, name) !== undefined).toSorted()).toEqual(
      CARRIES_THE_RETRY_OR_SENDS_NOTHING,
    );
  });

  it('refuses the ways round its retry, in the types and when the types are silenced', () => {
    const { $client } = buildDatabaseReader({}).getDatabase();

    // @ts-expect-error -- a tagged template would leave through the pool, without the retry
    const tag: (statement: TemplateStringsArray) => unknown = $client;
    expect(() => tag`select 1`).toThrow('a tagged template would leave through the pool');
    // @ts-expect-error -- `reserve` lends a connection the schema change may have outdated
    expect($client.reserve).toBeUndefined();
    // @ts-expect-error -- `file` sends its statement through the pool, without the retry
    expect($client.file).toBeUndefined();
  });
});
