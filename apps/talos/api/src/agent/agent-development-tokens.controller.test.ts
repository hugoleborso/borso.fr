import { beforeEach, describe, expect, it } from 'vitest';
import { requestJson } from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { createApp } from '../app';
import {
  buildDevelopmentSecrets,
  describeDevelopmentServer,
  readDevelopmentSecret,
} from '../development-server.core';
import { useSecretReader } from '../helpers/secrets/secrets.setup';
import { AGENT_TOKEN_NAMES } from './agent-token.core';

const PRINTED_AUTHORIZATION = /^\[dev:api\] agent token (\w+): -H 'Authorization: (Bearer .+)'$/u;

// @FollowsBlueprint test-back-e2e
describe('/api/agent on the development server', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('accepts each Authorization header the development server prints, as its own token', async () => {
    const secrets = buildDevelopmentSecrets(undefined);
    useSecretReader(readDevelopmentSecret(secrets));
    const app = createApp();
    const lines = describeDevelopmentServer({ port: 0, databaseUrl: '', secrets });
    const printed = lines.flatMap((line) => {
      const match = PRINTED_AUTHORIZATION.exec(line);
      return match === null ? [] : [{ name: match[1], authorization: match[2] ?? '' }];
    });
    const answers = await Promise.all(
      printed.map(async ({ name, authorization }) => {
        const response = await requestJson(app, '/api/agent/status', {
          headers: { authorization },
        });
        const body: { tokenName?: unknown } = await response.json();
        return { name, status: response.status, tokenName: body.tokenName };
      }),
    );
    expect(answers).toStrictEqual(
      AGENT_TOKEN_NAMES.map((name) => ({ name, status: 200, tokenName: name })),
    );
  });
});
