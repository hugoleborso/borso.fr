import { describe, expect, it } from 'vitest';
import { AGENT_TOKEN_NAMES } from './agent/agent-token.core';
import {
  buildDevelopmentSecrets,
  describeDevelopmentServer,
  readDevelopmentSecret,
} from './development-server.core';

const DATABASE_URL = 'postgresql://lastloop@127.0.0.1:50600/talos_dev_1';
const PORT = 3009;

// @FollowsBlueprint test-pure-unit
describe('buildDevelopmentSecrets', () => {
  it('uses the bootstrap code it is given, and a fixed one when none is', () => {
    expect(buildDevelopmentSecrets('mon-code')['bootstrap-code']).toBe('mon-code');
    expect(buildDevelopmentSecrets(undefined)['bootstrap-code']).toBe('talos-dev');
  });

  it('gives every agent token a distinct value', () => {
    const secrets = buildDevelopmentSecrets(undefined);
    const tokens = AGENT_TOKEN_NAMES.map((name) => secrets[`agent-token-${name}`]);
    expect(new Set(tokens).size).toBe(AGENT_TOKEN_NAMES.length);
  });
});

// @FollowsBlueprint test-pure-unit
describe('readDevelopmentSecret', () => {
  it('answers each secret from the development table, and nothing for one it lacks', async () => {
    const read = readDevelopmentSecret(buildDevelopmentSecrets('mon-code'));
    expect(await read('bootstrap-code')).toBe('mon-code');
    expect(await read('agent-token-mac')).toBe('talos-dev-agent-mac');
    expect(await read('fire-token')).toBeUndefined();
  });
});

// @FollowsBlueprint test-pure-unit
describe('describeDevelopmentServer', () => {
  const secrets = buildDevelopmentSecrets('mon-code');

  it('prints the address, the bootstrap code, the notify secret and the database URL', () => {
    const lines = describeDevelopmentServer({ port: PORT, databaseUrl: DATABASE_URL, secrets });
    expect(lines).toStrictEqual([
      '[dev:api] talos api listening on http://localhost:3009',
      '[dev:api] bootstrap code: mon-code',
      '[dev:api] notify secret: talos-dev-notify',
      "[dev:api] agent token lecture: -H 'Authorization: Bearer talos-dev-agent-lecture'",
      "[dev:api] agent token build: -H 'Authorization: Bearer talos-dev-agent-build'",
      "[dev:api] agent token mac: -H 'Authorization: Bearer talos-dev-agent-mac'",
      `[dev:api] database: ${DATABASE_URL}`,
    ]);
  });

  it('prints one Authorization header per agent token name, carrying that token', () => {
    const lines = describeDevelopmentServer({ port: PORT, databaseUrl: DATABASE_URL, secrets });
    for (const name of AGENT_TOKEN_NAMES) {
      const header = `-H 'Authorization: Bearer ${secrets[`agent-token-${name}`]}'`;
      expect(lines).toContain(`[dev:api] agent token ${name}: ${header}`);
    }
  });
});
