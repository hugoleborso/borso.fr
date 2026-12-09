import { serve } from '@hono/node-server';
import { createApp } from './app';
import {
  buildDevelopmentSecrets,
  describeDevelopmentServer,
  readDevelopmentSecret,
} from './development-server.core';
import { useSecretReader } from './helpers/secrets/secrets.setup';

const DEFAULT_PORT = 3009;
const secrets = buildDevelopmentSecrets(process.env.TALOS_DEV_BOOTSTRAP_CODE);

process.env.TALOS_RP_ID ??= 'localhost';
process.env.OAUTH_ISSUER ??= 'http://localhost:5180';
const port = Number(process.env.PORT ?? DEFAULT_PORT);

useSecretReader(readDevelopmentSecret(secrets));

// @FollowsBlueprint api-dev-entrypoint
const app = createApp();

serve({ fetch: app.fetch, port }, (info) => {
  const databaseUrl = process.env.DATABASE_URL ?? '';
  for (const line of describeDevelopmentServer({ port: info.port, databaseUrl, secrets }))
    console.log(line);
});
