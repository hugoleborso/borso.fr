/**
 * @vitest-environment node
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DsqlClusterStack } from '@borso/infra';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildArchipelAppStack } from '../lib/stack.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(HERE, '..', '..');
const FAKE_ASSETS_DIR = path.join(WORKSPACE_ROOT, 'site');
const API_ENTRY = path.join(WORKSPACE_ROOT, 'api', 'src', 'main.ts');
const WEBSOCKET_ENTRY = path.join(WORKSPACE_ROOT, 'api', 'src', 'main.websocket.ts');
const MIGRATIONS_DIR = path.join(WORKSPACE_ROOT, 'api', 'src', 'database', 'migrations');
const PREVIEW_PR_NUMBER = 1;
const PROD_DOMAIN = 'archipel.borso.fr';
const ACCOUNT = '123456789012';

const SYNTH_WARMUP_TIMEOUT_MILLISECONDS = 300_000;

const API_FUNCTION_LOGICAL_ID_FRAGMENT = 'AppApiFn';
const WEBSOCKET_FUNCTION_LOGICAL_ID_FRAGMENT = 'RealtimeFn';
const API_FUNCTION_ROLE = '^AppApiFnServiceRole';
const WEBSOCKET_FUNCTION_ROLE = '^RealtimeFnServiceRole';
const MANAGE_CONNECTIONS_ACTION = 'execute-api:ManageConnections';
const PROD_ERROR_REPORTING = {
  dsn: 'https://public-key@o1.ingest.de.sentry.io/2',
  release: '0123abcd',
};

const PROD_GOOGLE_CLIENT_ID = 'prod-client.apps.googleusercontent.com';

const templateByStage = new Map<string, Template>();

// @FollowsBlueprint test-cdk-synth
function synthAppStack(stage: 'prod' | 'preview'): Template {
  const cached = templateByStage.get(stage);
  if (cached !== undefined) return cached;
  const synthesized = buildAppStackTemplate(stage);
  templateByStage.set(stage, synthesized);
  return synthesized;
}

function buildAppStackTemplate(stage: 'prod' | 'preview'): Template {
  const app = new App();
  const env = { account: ACCOUNT, region: 'eu-west-3' };
  const clusterStack = new DsqlClusterStack(app, 'archipel-cluster', { app: 'archipel', env });
  const stack = new Stack(app, stage === 'prod' ? 'archipel-prod' : 'archipel-pr-1', { env });
  buildArchipelAppStack({
    scope: stack,
    stage,
    ...(stage === 'preview' ? { prNumber: PREVIEW_PR_NUMBER } : {}),
    domainName: stage === 'prod' ? PROD_DOMAIN : undefined,
    assetsPath: FAKE_ASSETS_DIR,
    apiEntry: API_ENTRY,
    websocketEntry: WEBSOCKET_ENTRY,
    migrationsPath: MIGRATIONS_DIR,
    cluster: clusterStack.cluster,
    ...(stage === 'prod'
      ? { errorReporting: PROD_ERROR_REPORTING, googleClientId: PROD_GOOGLE_CLIENT_ID }
      : {}),
  });
  return Template.fromStack(stack);
}

function hasProperty(properties: unknown, name: string): boolean {
  return typeof properties === 'object' && properties !== null && name in properties;
}

function readEnvironmentVariables(resource: {
  readonly Properties?: unknown;
}): Record<string, unknown> {
  const properties = resource.Properties;
  if (typeof properties !== 'object' || properties === null) return {};
  if (!('Environment' in properties)) return {};
  const environment = properties.Environment;
  if (typeof environment !== 'object' || environment === null) return {};
  if (!('Variables' in environment)) return {};
  const variables = environment.Variables;
  return typeof variables === 'object' && variables !== null ? { ...variables } : {};
}

function readApiFunctionVariables(
  template: Template,
  logicalIdFragment = API_FUNCTION_LOGICAL_ID_FRAGMENT,
): Record<string, unknown> {
  const apiFunction = Object.entries(template.findResources('AWS::Lambda::Function')).find(
    ([logicalId]) => logicalId.includes(logicalIdFragment),
  )?.[1];
  expect(apiFunction).toBeDefined();
  return apiFunction === undefined ? {} : readEnvironmentVariables(apiFunction);
}

describe('archipel app stack', () => {
  beforeAll(() => {
    synthAppStack('prod');
    synthAppStack('preview');
  }, SYNTH_WARMUP_TIMEOUT_MILLISECONDS);

  it('serves prod from a bucket named after the account, since the short name may belong to someone else', () => {
    const prodTemplate = synthAppStack('prod');
    expect(Object.values(prodTemplate.findResources('AWS::S3::Bucket'))).toHaveLength(1);
    prodTemplate.hasResourceProperties(
      'AWS::S3::Bucket',
      Match.objectLike({ BucketName: `archipel-prod-${ACCOUNT}` }),
    );
    expect(synthAppStack('preview').findResources('AWS::S3::Bucket')).toEqual({});
  });

  it('runs one API function per stage', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const functionIds = Object.keys(
        synthAppStack(stage).findResources('AWS::Lambda::Function'),
      ).filter((logicalId) => logicalId.includes(API_FUNCTION_LOGICAL_ID_FRAGMENT));
      expect(functionIds).toHaveLength(1);
    }
  });

  it('hands the API function the cluster endpoint, its stage schema and its role', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const variables = readApiFunctionVariables(synthAppStack(stage));
      expect(Object.keys(variables)).toEqual(
        expect.arrayContaining(['DSQL_ENDPOINT', 'DSQL_SCHEMA', 'DSQL_ROLE']),
      );
    }
  });

  it('applies the migrations through one schema resource per stage', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const schemaResources = Object.values(
        synthAppStack(stage).findResources('AWS::CloudFormation::CustomResource'),
      ).filter((resource) => hasProperty(resource.Properties, 'schemaName'));
      expect(schemaResources).toHaveLength(1);
    }
  });

  it('declares no Secrets Manager resources', () => {
    for (const stage of ['prod', 'preview'] as const) {
      expect(synthAppStack(stage).findResources('AWS::SecretsManager::Secret')).toEqual({});
    }
  });

  it('declares one WebSocket API per stage, named after the stage', () => {
    const expectedNames = {
      prod: 'archipel-prod-websocket',
      preview: 'archipel-preview-websocket',
    };
    for (const stage of ['prod', 'preview'] as const) {
      synthAppStack(stage).hasResourceProperties(
        'AWS::ApiGatewayV2::Api',
        Match.objectLike({ Name: expectedNames[stage], ProtocolType: 'WEBSOCKET' }),
      );
    }
  });

  it('hands the HTTP API both channel addresses, the one it posts to and the one it advertises', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const variables = readApiFunctionVariables(synthAppStack(stage));
      expect(variables).toHaveProperty('WEBSOCKET_CALLBACK_URL');
      expect(variables).toHaveProperty('WEBSOCKET_CLIENT_URL');
    }
  });

  it('gives the WebSocket handler the database it writes a connection row into', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const variables = readApiFunctionVariables(
        synthAppStack(stage),
        WEBSOCKET_FUNCTION_LOGICAL_ID_FRAGMENT,
      );
      expect(variables).toHaveProperty('DSQL_ENDPOINT');
      expect(variables.DSQL_SCHEMA).toBe(stage === 'prod' ? 'prod' : 'pr_1');
    }
  });

  it('hands both handlers the error reporting project and release when one is configured, and none otherwise', () => {
    for (const fragment of [
      API_FUNCTION_LOGICAL_ID_FRAGMENT,
      WEBSOCKET_FUNCTION_LOGICAL_ID_FRAGMENT,
    ]) {
      expect(readApiFunctionVariables(synthAppStack('prod'), fragment)).toMatchObject({
        SENTRY_DSN: PROD_ERROR_REPORTING.dsn,
        SENTRY_RELEASE: PROD_ERROR_REPORTING.release,
      });
      const previewVariables = readApiFunctionVariables(synthAppStack('preview'), fragment);
      expect(previewVariables).not.toHaveProperty('SENTRY_DSN');
    }
  });

  it.each([
    ['HTTP API, which pushes views', API_FUNCTION_ROLE],
    ['WebSocket function, which pushes who is connected', WEBSOCKET_FUNCTION_ROLE],
  ])('lets the role of the %s manage connections', (_function, role) => {
    for (const stage of ['prod', 'preview'] as const) {
      synthAppStack(stage).hasResourceProperties(
        'AWS::IAM::Policy',
        Match.objectLike({
          Roles: [{ Ref: Match.stringLikeRegexp(role) }],
          PolicyDocument: Match.objectLike({
            Statement: Match.arrayWith([
              Match.objectLike({ Action: MANAGE_CONNECTIONS_ACTION, Effect: 'Allow' }),
            ]),
          }),
        }),
      );
    }
  });

  it('hands the API the site origin passkeys and account links use, and the account sender', () => {
    expect(readApiFunctionVariables(synthAppStack('prod'))).toMatchObject({
      WEBAUTHN_RELYING_PARTY_ID: PROD_DOMAIN,
      WEBAUTHN_ORIGIN: `https://${PROD_DOMAIN}`,
      ACCOUNT_EMAIL_SENDER: 'Archipel <compte@archipel.borso.fr>',
      GOOGLE_CLIENT_ID: PROD_GOOGLE_CLIENT_ID,
    });
    const preview = readApiFunctionVariables(synthAppStack('preview'));
    expect(preview.WEBAUTHN_ORIGIN).toContain('archipel');
    expect(preview).not.toHaveProperty('GOOGLE_CLIENT_ID');
  });

  it('lets the HTTP API send account e-mail from the archipel.borso.fr identity only', () => {
    synthAppStack('prod').hasResourceProperties(
      'AWS::IAM::Policy',
      Match.objectLike({
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: 'ses:SendEmail',
              Effect: 'Allow',
              Resource: 'arn:aws:ses:eu-west-3:123456789012:identity/archipel.borso.fr',
            }),
          ]),
        }),
      }),
    );
  });

  it('declares the custom prod domain alias on the CloudFront distribution', () => {
    synthAppStack('prod').hasResourceProperties(
      'AWS::CloudFront::Distribution',
      Match.objectLike({
        DistributionConfig: Match.objectLike({ Aliases: Match.arrayWith([PROD_DOMAIN]) }),
      }),
    );
  });
});
