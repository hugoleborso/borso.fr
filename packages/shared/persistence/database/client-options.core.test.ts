import postgres from 'postgres';
import { describe, expect, it, vi } from 'vitest';
import { buildDsqlClientOptions, buildLocalClientOptions } from './client-options.core';
import { CONFLICTED_WRITE_MAX_ATTEMPTS } from './conflict-abort.core';

const CONNECTION = {
  endpoint: 'cluster.dsql.eu-west-3.on.aws',
  schemaName: 'an_app_prod',
  roleName: 'an_app_api',
};
const UPPER_CASE_TEXT = { to: 0, from: [25], serialize: String, parse: String };

// @FollowsBlueprint test-pure-unit
describe('the options each database client is opened with', () => {
  it('reaches the schema of the stage over TLS, with a password read per connection and no array-type query', () => {
    const readPassword = vi.fn(async () => await Promise.resolve('token'));

    expect(buildDsqlClientOptions(CONNECTION, readPassword, {})).toEqual({
      types: { bigint: postgres.BigInt },
      fetch_types: false,
      max: 4,
      host: 'cluster.dsql.eu-west-3.on.aws',
      port: 5432,
      database: 'postgres',
      user: 'an_app_api',
      ssl: 'require',
      password: readPassword,
      connection: { search_path: 'an_app_prod' },
    });
    expect(readPassword).not.toHaveBeenCalled();
  });

  it('holds fewer connections than a refused statement has attempts, so one attempt meets a session already refreshed', () => {
    const { max } = buildDsqlClientOptions(CONNECTION, vi.fn(), {});

    expect(max).toBeLessThan(CONFLICTED_WRITE_MAX_ATTEMPTS);
  });

  it('reads the column types an application adds, in production and on a laptop alike', () => {
    const types = { upperCaseText: UPPER_CASE_TEXT, bigint: postgres.BigInt };

    expect(buildLocalClientOptions({ upperCaseText: UPPER_CASE_TEXT })).toEqual({
      types,
      fetch_types: false,
    });
    expect(
      buildDsqlClientOptions(CONNECTION, vi.fn(), { upperCaseText: UPPER_CASE_TEXT }).types,
    ).toEqual(types);
  });
});
