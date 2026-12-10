import { AGENT_TOKEN_NAMES, type AgentTokenName } from './agent/agent-token.core';
import type { SecretName, SecretReader } from './helpers/secrets/secrets.setup';

type PrintedSecretName = `agent-token-${AgentTokenName}` | 'bootstrap-code' | 'notify-secret';

export type DevelopmentSecrets = Readonly<
  Partial<Record<SecretName, string>> & Record<PrintedSecretName, string>
>;

export interface DevelopmentServer {
  readonly port: number;
  readonly databaseUrl: string;
  readonly secrets: DevelopmentSecrets;
}

const DEFAULT_BOOTSTRAP_CODE = 'talos-dev';
const LINE_PREFIX = '[dev:api]';
const FIXED_DEVELOPMENT_SECRETS = {
  'session-hmac': 'talos-dev-session-hmac',
  'notify-secret': 'talos-dev-notify',
  'vapid-public':
    'BETuWdutrn7_RTt1NXs7g5lGCtPBs9g7cfeZlYtFmaSaDzDaWnPnBfWCZFxi8lBChY9S6kMLWGySeXdwmyv9LQ4',
  'vapid-private': '1QIrIuxi_wMMNHRAiyIY6XKW6UsnRDmf38w-yg13VxU',
  'agent-token-lecture': 'talos-dev-agent-lecture',
  'agent-token-build': 'talos-dev-agent-build',
  'agent-token-mac': 'talos-dev-agent-mac',
} as const;

// @FollowsBlueprint core-lookup-table
export function buildDevelopmentSecrets(bootstrapCode: string | undefined): DevelopmentSecrets {
  return {
    ...FIXED_DEVELOPMENT_SECRETS,
    'bootstrap-code': bootstrapCode ?? DEFAULT_BOOTSTRAP_CODE,
  };
}

export function readDevelopmentSecret(secrets: DevelopmentSecrets): SecretReader {
  return async (name) => await Promise.resolve(secrets[name]);
}

// @FollowsBlueprint core-serializer
export function describeDevelopmentServer(server: DevelopmentServer): readonly string[] {
  const { secrets } = server;
  return [
    `talos api listening on http://localhost:${String(server.port)}`,
    `bootstrap code: ${secrets['bootstrap-code']}`,
    `notify secret: ${secrets['notify-secret']}`,
    ...AGENT_TOKEN_NAMES.map(
      (name) => `agent token ${name}: -H 'Authorization: Bearer ${secrets[`agent-token-${name}`]}'`,
    ),
    `database: ${server.databaseUrl}`,
  ].map((line) => `${LINE_PREFIX} ${line}`);
}
