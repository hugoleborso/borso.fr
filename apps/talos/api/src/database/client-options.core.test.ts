import postgres from 'postgres';
import { describe, expect, it, vi } from 'vitest';
import { buildDsqlClientOptions, buildLocalClientOptions } from './client-options.core';

const CONNECTION = { endpoint: 'cluster.dsql.test', schemaName: 'prod', roleName: 'talos_api' };

// @FollowsBlueprint test-pure-unit
describe('buildDsqlClientOptions', () => {
  it('reaches the schema of the stage over TLS, with a password read per connection', () => {
    const readPassword = vi.fn(async () => await Promise.resolve('token'));
    expect(buildDsqlClientOptions(CONNECTION, readPassword)).toMatchObject({
      host: 'cluster.dsql.test',
      port: 5432,
      database: 'postgres',
      user: 'talos_api',
      ssl: 'require',
      password: readPassword,
      connection: { search_path: 'prod' },
    });
    expect(readPassword).not.toHaveBeenCalled();
  });

  it('asks no connection for its array types', () => {
    expect(
      buildDsqlClientOptions(CONNECTION, async () => await Promise.resolve('token')).fetch_types,
    ).toBe(false);
    expect(buildLocalClientOptions().fetch_types).toBe(false);
  });
});

describe('the types both clients read', () => {
  const { types } = buildLocalClientOptions();

  it('reads a bigint as a bigint', () => {
    expect(types.bigint).toBe(postgres.BigInt);
  });

  it.each([
    [types.textArray, [1003, 1009, 1014, 1015, 2951], '{1,b}', ['1', 'b']],
    [types.numberArray, [1005, 1007, 1021, 1022, 1028], '{1,NaN}', [1, null]],
    [types.wholeNumberArray, [1016], '{1,9007199254740993}', [1, '9007199254740993']],
    [types.booleanArray, [1000], '{t,f}', [true, false]],
    [types.jsonArray, [199, 3807], '{"{}",1}', [{}, 1]],
  ])('reads the arrays of %o', (type, oids, text, elements) => {
    expect(type.from).toEqual(oids);
    expect(type.parse(text)).toEqual(elements);
  });
});
