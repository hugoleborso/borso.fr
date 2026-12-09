import { serve } from '@hono/node-server';
import { AGENT_TOKEN_NAMES } from './agent/agent-token.core';
import { createApp } from './app';
import { type SecretName, useSecretReader } from './helpers/secrets/secrets.setup';

const DEFAULT_PORT = 3009;
const DEVELOPMENT_SECRETS: Partial<Record<SecretName, string>> = {
  'session-hmac': 'talos-dev-session-hmac',
  'bootstrap-code': process.env.TALOS_DEV_BOOTSTRAP_CODE ?? 'talos-dev',
  'notify-secret': 'talos-dev-notify',
  'vapid-public':
    'BETuWdutrn7_RTt1NXs7g5lGCtPBs9g7cfeZlYtFmaSaDzDaWnPnBfWCZFxi8lBChY9S6kMLWGySeXdwmyv9LQ4',
  'vapid-private': '1QIrIuxi_wMMNHRAiyIY6XKW6UsnRDmf38w-yg13VxU',
  'agent-token-lecture': 'talos-dev-agent-lecture',
  'agent-token-build': 'talos-dev-agent-build',
  'agent-token-mac': 'talos-dev-agent-mac',
};

process.env.TALOS_RP_ID ??= 'localhost';
process.env.OAUTH_ISSUER ??= 'http://localhost:5180';
const port = Number(process.env.PORT ?? DEFAULT_PORT);

useSecretReader(async (name) => await Promise.resolve(DEVELOPMENT_SECRETS[name]));

// @FollowsBlueprint api-dev-entrypoint
const app = createApp();

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`[dev:api] talos api listening on http://localhost:${info.port}`);
  console.log(`[dev:api] bootstrap code: ${DEVELOPMENT_SECRETS['bootstrap-code'] ?? ''}`);
  console.log(`[dev:api] notify secret: ${DEVELOPMENT_SECRETS['notify-secret'] ?? ''}`);
  for (const name of AGENT_TOKEN_NAMES) {
    const token = DEVELOPMENT_SECRETS[`agent-token-${name}`] ?? '';
    console.log(`[dev:api] agent token ${name}: -H 'Authorization: Bearer ${token}'`);
  }
  console.log(`[dev:api] database: ${process.env.DATABASE_URL ?? ''}`);
});
