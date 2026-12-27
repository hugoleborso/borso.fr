/**
 * @vitest-environment node
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DsqlClusterStack } from '@borso/infra';
import { App, Stack } from 'aws-cdk-lib';
import { BUNDLING_STACKS } from 'aws-cdk-lib/cx-api';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ABANDONED_CLAIM_SECONDS } from '@api/idempotent-writes/idempotent-writes.core';
import { PRAGMA_REQUEST_HEADER_NAMES } from '@domain/request-headers.core';
import { LONGEST_ANSWER_WAIT_MS } from '../../site/src/lib/band/deadline.utils';
import { buildPragmaAppStack } from '../lib/stack.js';

const corsHeadersSchema = z.object({
  Properties: z.object({
    CorsConfiguration: z.object({ AllowHeaders: z.array(z.string()) }).optional(),
  }),
});

const NO_STACK: readonly string[] = [];
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(HERE, '..', '..');
const FAKE_ASSETS_DIR = path.join(WORKSPACE_ROOT, 'site');
const FAKE_API_ENTRY = path.join(WORKSPACE_ROOT, 'api', 'src', 'main.ts');
const WEBSOCKET_ENTRY = path.join(WORKSPACE_ROOT, 'api', 'src', 'main.websocket.ts');
const FAKE_MIGRATIONS_DIR = path.join(WORKSPACE_ROOT, 'api', 'src', 'database', 'migrations');
const PREVIEW_PR_NUMBER = 1;
const PROD_ERROR_REPORTING = {
  dsn: 'https://public-key@o1.ingest.de.sentry.io/2',
  release: '0123abcd',
};

const SYNTH_WARMUP_TIMEOUT_MILLISECONDS = 300_000;
const WEBSOCKET_FUNCTION_LOGICAL_ID_FRAGMENT = 'RealtimeFn';
const MANAGE_CONNECTIONS_ACTION = 'execute-api:ManageConnections';
const DSQL_CONNECT_ACTION = 'dsql:DbConnect';

const templateByStage = new Map<string, Template>();

const policyStatementSchema = z.object({
  Properties: z.object({
    PolicyDocument: z.object({
      Statement: z.array(z.object({ Action: z.unknown(), Resource: z.unknown() })),
    }),
  }),
});

// @FollowsBlueprint test-cdk-synth
function synthAppStack(stage: 'prod' | 'preview'): Template {
  const cached = templateByStage.get(stage);
  if (cached !== undefined) return cached;
  const synthesized = buildAppStackTemplate(stage);
  templateByStage.set(stage, synthesized);
  return synthesized;
}

function buildAppStackTemplate(stage: 'prod' | 'preview'): Template {
  const app = new App({ context: { [BUNDLING_STACKS]: NO_STACK } });
  const env = { account: '123456789012', region: 'eu-west-3' };
  const clusterStack = new DsqlClusterStack(app, 'pragma-cluster', {
    app: 'pragma',
    env,
  });
  const stack = new Stack(app, stage === 'prod' ? 'pragma-prod' : 'pragma-pr-1', { env });
  buildPragmaAppStack({
    scope: stack,
    stage,
    ...(stage === 'preview' ? { prNumber: PREVIEW_PR_NUMBER } : {}),
    domainName: stage === 'prod' ? 'pragma-music.fr' : undefined,
    assetsPath: FAKE_ASSETS_DIR,
    apiEntry: FAKE_API_ENTRY,
    websocketEntry: WEBSOCKET_ENTRY,
    migrationsPath: FAKE_MIGRATIONS_DIR,
    cluster: clusterStack.cluster,
    ...(stage === 'prod' ? { errorReporting: PROD_ERROR_REPORTING } : {}),
  });
  return Template.fromStack(stack);
}

function readEnvVars(resource: { readonly Properties?: unknown }): Record<string, unknown> {
  const properties = resource.Properties;
  if (typeof properties !== 'object' || properties === null) return {};
  if (!('Environment' in properties)) return {};
  const environment = properties.Environment;
  if (typeof environment !== 'object' || environment === null) return {};
  if (!('Variables' in environment)) return {};
  const variables = environment.Variables;
  return typeof variables === 'object' && variables !== null ? { ...variables } : {};
}

function readParameterReadGrant(stage: 'prod' | 'preview'): string {
  const policies = synthAppStack(stage).findResources('AWS::IAM::Policy');
  const statements = Object.values(policies).flatMap(
    (policy) => policyStatementSchema.parse(policy).Properties.PolicyDocument.Statement,
  );
  const grants = statements.filter((statement) => statement.Action === 'ssm:GetParameter');
  expect(grants).toHaveLength(1);
  return JSON.stringify(grants[0]?.Resource);
}

function readApiVariables(stage: 'prod' | 'preview'): Record<string, unknown> {
  const functions = synthAppStack(stage).findResources('AWS::Lambda::Function');
  const apiFunction = Object.entries(functions).find(([logicalId]) =>
    logicalId.includes('AppApiFn'),
  )?.[1];
  return apiFunction === undefined ? {} : readEnvVars(apiFunction);
}

function readSchemaCloneConfig(template: Template): unknown {
  for (const resource of Object.values(
    template.findResources('AWS::CloudFormation::CustomResource'),
  )) {
    const properties: unknown = resource.Properties;
    if (typeof properties !== 'object' || properties === null) continue;
    if (!('cloneFromSchema' in properties)) continue;
    return properties.cloneFromSchema;
  }
  return undefined;
}

function readSchemaReaderBlocklist(template: Template): unknown {
  for (const resource of Object.values(
    template.findResources('AWS::CloudFormation::CustomResource'),
  )) {
    const properties: unknown = resource.Properties;
    if (typeof properties !== 'object' || properties === null) continue;
    if (!('readerTableBlocklist' in properties)) continue;
    return properties.readerTableBlocklist;
  }
  return undefined;
}

function readSchemaReader(template: Template): unknown {
  for (const resource of Object.values(
    template.findResources('AWS::CloudFormation::CustomResource'),
  )) {
    const properties: unknown = resource.Properties;
    if (typeof properties !== 'object' || properties === null) continue;
    if (!('readerPrincipalArns' in properties)) continue;
    return properties.readerPrincipalArns;
  }
  return undefined;
}

describe('pragma read-only agent access (ADR-2026-10-25T0054)', () => {
  beforeAll(() => {
    synthAppStack('prod');
    synthAppStack('preview');
  }, SYNTH_WARMUP_TIMEOUT_MILLISECONDS);

  it('maps the AI-Dev-ReadOnly user to a SELECT-only role on prod', () => {
    expect(JSON.stringify(readSchemaReader(synthAppStack('prod')))).toContain(
      ':iam::123456789012:user/AI-Dev-ReadOnly',
    );
  });

  it('keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email', () => {
    expect(readSchemaReaderBlocklist(synthAppStack('prod'))).toStrictEqual([
      'app_config',
      'member_credential',
      'auth_account',
      'assistant_authorization_code',
      'assistant_client',
      'assistant_grant',
      'assistant_grant_use',
      'auth_attempt',
      'auth_oauth_access_token',
      'auth_oauth_client',
      'auth_oauth_client_assertion',
      'auth_oauth_client_resource',
      'auth_oauth_consent',
      'auth_oauth_refresh_token',
      'auth_oauth_resource',
      'auth_passkey',
      'auth_session',
      'auth_signing_secret',
      'auth_verification',
      'calendar_feed',
      'concert_registration',
      'idempotent_write',
      'member_calendar_feed',
      'member_passkey',
      'push_subscription',
      'realtime_connection',
      'spotify_connection',
      'vapid_key_pair',
      'webauthn_challenge',
      'audience_suggestion',
      'audience_vote',
      'auth_user',
    ]);
  });

  it('maps no reader on a preview, which holds a copy of prod and nothing more', () => {
    expect(readSchemaReader(synthAppStack('preview'))).toBeUndefined();
  });
});

describe('pragma preview schema cloning', () => {
  beforeAll(() => {
    synthAppStack('prod');
    synthAppStack('preview');
  }, SYNTH_WARMUP_TIMEOUT_MILLISECONDS);

  it('never clones on prod, where source and target would be the same schema', () => {
    expect(readSchemaCloneConfig(synthAppStack('prod'))).toBeUndefined();
  });

  it('clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair', () => {
    expect(readSchemaCloneConfig(synthAppStack('preview'))).toEqual({
      sourceSchemaName: 'prod',
      tableBlocklist: [
        'assistant_authorization_code',
        'assistant_client',
        'assistant_grant',
        'assistant_grant_use',
        'auth_attempt',
        'auth_oauth_access_token',
        'auth_oauth_client',
        'auth_oauth_client_assertion',
        'auth_oauth_client_resource',
        'auth_oauth_consent',
        'auth_oauth_refresh_token',
        'auth_oauth_resource',
        'auth_passkey',
        'auth_session',
        'auth_signing_secret',
        'auth_verification',
        'calendar_feed',
        'concert_registration',
        'idempotent_write',
        'member_calendar_feed',
        'member_passkey',
        'push_subscription',
        'realtime_connection',
        'spotify_connection',
        'vapid_key_pair',
        'webauthn_challenge',
      ],
      tablesToReplace: ['app_config', 'member_credential', 'auth_account'],
      columnsToNullify: { member: ['avatar_s3_key'] },
    });
  });
});

function listApiTimeouts(): readonly number[] {
  const functions = synthAppStack('prod').findResources('AWS::Lambda::Function', {
    Properties: { FunctionName: Match.stringLikeRegexp('api') },
  });
  return Object.values(functions).map(
    (resource) =>
      z.object({ Properties: z.object({ Timeout: z.number() }) }).parse(resource).Properties
        .Timeout,
  );
}

describe('pragma app stack', () => {
  it('gives the API 20 seconds, enough to read every calendar feed in turn', () => {
    synthAppStack('prod').hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: Match.stringLikeRegexp('api'),
      Timeout: 20,
    });
  });

  it('waits longer than the API may run before it takes a write for abandoned', () => {
    const timeouts = listApiTimeouts();
    expect(timeouts).not.toHaveLength(0);
    expect(ABANDONED_CLAIM_SECONDS).toBeGreaterThan(Math.max(...timeouts));
  });

  it('waits longer than the API may run before the phone takes an answer for lost', () => {
    const timeouts = listApiTimeouts();
    expect(timeouts).not.toHaveLength(0);
    expect(LONGEST_ANSWER_WAIT_MS / 1000).toBeGreaterThan(Math.max(...timeouts));
  });

  it('declares no Secrets Manager resources — auth state lives in the DB (ADR-2026-05-19T1955)', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const template = synthAppStack(stage);
      expect(template.findResources('AWS::SecretsManager::Secret')).toEqual({});
    }
  });

  it('declares the uploads bucket with the expected name on prod', () => {
    const prodTemplate = synthAppStack('prod');
    prodTemplate.hasResourceProperties(
      'AWS::S3::Bucket',
      Match.objectLike({ BucketName: 'pragma-prod-uploads' }),
    );
  });

  it('declares the uploads bucket with the PR suffix on preview', () => {
    const previewTemplate = synthAppStack('preview');
    previewTemplate.hasResourceProperties(
      'AWS::S3::Bucket',
      Match.objectLike({ BucketName: 'pragma-preview-uploads-1' }),
    );
  });

  it('blocks all public access on the uploads bucket', () => {
    const prodTemplate = synthAppStack('prod');
    prodTemplate.hasResourceProperties(
      'AWS::S3::Bucket',
      Match.objectLike({
        PublicAccessBlockConfiguration: {
          BlockPublicAcls: true,
          BlockPublicPolicy: true,
          IgnorePublicAcls: true,
          RestrictPublicBuckets: true,
        },
      }),
    );
  });

  it('exposes the GET/PUT CORS pair the front-end uses to upload chart variants', () => {
    const prodTemplate = synthAppStack('prod');
    prodTemplate.hasResourceProperties(
      'AWS::S3::Bucket',
      Match.objectLike({
        BucketName: 'pragma-prod-uploads',
        CorsConfiguration: Match.objectLike({
          CorsRules: Match.arrayWith([
            Match.objectLike({
              AllowedMethods: ['PUT', 'GET'],
            }),
          ]),
        }),
      }),
    );
  });

  it('lets every request header the site sends through the API preflight a preview site sends', () => {
    const httpApis = synthAppStack('preview').findResources('AWS::ApiGatewayV2::Api');
    const allowedHeaders = Object.values(httpApis).flatMap(
      (httpApi) =>
        corsHeadersSchema.parse(httpApi).Properties.CorsConfiguration?.AllowHeaders ?? [],
    );
    expect(allowedHeaders).toStrictEqual(expect.arrayContaining([...PRAGMA_REQUEST_HEADER_NAMES]));
  });

  it('mounts the test-seed flag only on non-prod stacks', () => {
    const prodFunctions = synthAppStack('prod').findResources('AWS::Lambda::Function');
    for (const lambdaFunction of Object.values(prodFunctions)) {
      expect(readEnvVars(lambdaFunction)).not.toHaveProperty('ALLOW_TEST_SEED');
    }
    const previewFunctions = synthAppStack('preview').findResources('AWS::Lambda::Function');
    const flagged = Object.values(previewFunctions).filter(
      (lambdaFunction) => 'ALLOW_TEST_SEED' in readEnvVars(lambdaFunction),
    );
    expect(flagged.length).toBeGreaterThan(0);
  });

  it('injects UPLOADS_BUCKET on the API Lambda for every stage', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const template = synthAppStack(stage);
      const functions = template.findResources('AWS::Lambda::Function');
      const apiFunction = Object.entries(functions).find(([logicalId]) =>
        logicalId.includes('AppApiFn'),
      )?.[1];
      expect(apiFunction, `api function not found in ${stage} template`).toBeDefined();
      const variables = apiFunction === undefined ? {} : readEnvVars(apiFunction);
      expect(variables).toHaveProperty('UPLOADS_BUCKET');
    }
  });

  it('passes the relying party of the stage a passkey is enrolled on', () => {
    const expectedOrigins = {
      preview: 'https://pragma-pr-1.preview.borso.fr',
      prod: 'https://pragma-music.fr',
    };
    for (const stage of ['prod', 'preview'] as const) {
      const template = synthAppStack(stage);
      const functions = template.findResources('AWS::Lambda::Function');
      const apiFunction = Object.entries(functions).find(([logicalId]) =>
        logicalId.includes('AppApiFn'),
      )?.[1];
      const variables = apiFunction === undefined ? {} : readEnvVars(apiFunction);
      const expectedOrigin = expectedOrigins[stage];
      expect(variables.WEBAUTHN_ORIGIN).toBe(expectedOrigin);
      expect(variables.WEBAUTHN_RELYING_PARTY_ID).toBe(new URL(expectedOrigin).hostname);
    }
  });

  it('tells the API which origin issues assistant tokens and which serves the consent page', () => {
    expect(readApiVariables('prod')).toMatchObject({
      OAUTH_ISSUER: 'https://pragma-music.fr',
      OAUTH_CONSENT_ORIGIN: 'https://pragma-music.fr',
    });
    expect(readApiVariables('preview')).toMatchObject({
      OAUTH_ISSUER: 'https://pragma-pr-1-api.preview.borso.fr',
      OAUTH_CONSENT_ORIGIN: 'https://pragma-pr-1.preview.borso.fr',
    });
  });

  it('routes the assistant and authorization paths on the prod domain to the API, after /api/*', () => {
    synthAppStack('prod').hasResourceProperties(
      'AWS::CloudFront::Distribution',
      Match.objectLike({
        DistributionConfig: Match.objectLike({
          CacheBehaviors: [
            '/api/*',
            '/mcp',
            '/oauth/authorize',
            '/oauth/token',
            '/oauth/register',
            '/oauth/revoke',
            '/.well-known/oauth-*',
          ].map((pathPattern) =>
            Match.objectLike({
              PathPattern: pathPattern,
              AllowedMethods: Match.arrayWith(['GET', 'OPTIONS', 'POST']),
            }),
          ),
        }),
      }),
    );
  });

  it('names the Spotify parameter and grants the API permission to read it', () => {
    expect(readApiVariables('prod').SPOTIFY_CREDENTIALS_PARAMETER).toBe(
      '/pragma/spotify-credentials',
    );
    expect(readParameterReadGrant('prod')).toContain(':parameter/pragma/spotify-credentials');
  });

  it('names the address Spotify returns to on production alone, and never moves Spotify elsewhere', () => {
    expect(readApiVariables('prod').SPOTIFY_REDIRECT_URI).toBe(
      'https://pragma-music.fr/api/spotify/callback',
    );
    expect(readApiVariables('preview')).not.toHaveProperty('SPOTIFY_REDIRECT_URI');
    for (const stage of ['prod', 'preview'] as const) {
      expect(readApiVariables(stage)).not.toHaveProperty('SPOTIFY_ACCOUNTS_ORIGIN');
      expect(readApiVariables(stage)).not.toHaveProperty('SPOTIFY_API_ORIGIN');
    }
  });

  it('grants reading exactly the Spotify parameter, and names no VAPID parameter', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const grant = readParameterReadGrant(stage);
      expect(grant.match(/:parameter\//g)).toHaveLength(1);
      expect(grant).not.toContain('vapid');
      expect(Object.keys(readApiVariables(stage)).join()).not.toContain('VAPID');
    }
    expect(synthAppStack('prod').findResources('AWS::SSM::Parameter')).toEqual({});
  });

  it('lets the API delete objects from the uploads bucket, so a deleted song takes its audio with it', () => {
    synthAppStack('prod').hasResourceProperties(
      'AWS::IAM::Policy',
      Match.objectLike({
        PolicyDocument: Match.objectLike({
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith(['s3:DeleteObject*']),
              Effect: 'Allow',
            }),
          ]),
        }),
      }),
    );
  });

  it('lets a preview API read takes and posters, and nothing else, from the production uploads bucket', () => {
    expect(readApiVariables('preview').PRODUCTION_UPLOADS_BUCKET).toBe('pragma-prod-uploads');
    const policies = synthAppStack('preview').findResources('AWS::IAM::Policy');
    const statements = Object.values(policies).flatMap(
      (policy) => policyStatementSchema.parse(policy).Properties.PolicyDocument.Statement,
    );
    const productionGrants = statements.filter((statement) =>
      JSON.stringify(statement.Resource).includes('pragma-prod-uploads'),
    );
    expect(productionGrants).toHaveLength(1);
    expect(productionGrants[0]?.Action).toBe('s3:GetObject');
    const grantedResources = JSON.stringify(productionGrants[0]?.Resource);
    expect(grantedResources).toContain(':::pragma-prod-uploads/take/*');
    expect(grantedResources).toContain(':::pragma-prod-uploads/poster/*');
    expect(grantedResources.match(/pragma-prod-uploads\//g)).toHaveLength(2);
  });

  it('names no production bucket on prod, which reads only its own', () => {
    expect(readApiVariables('prod')).not.toHaveProperty('PRODUCTION_UPLOADS_BUCKET');
  });

  it('keeps the Spotify secret itself out of the synthesized template', () => {
    const rendered = JSON.stringify(synthAppStack('prod').toJSON());
    expect(rendered).not.toContain('SPOTIFY_CREDENTIALS"');
    expect(rendered).toContain('/pragma/spotify-credentials');
  });

  it('hands the error reporting project and release to the API only when one is configured', () => {
    expect(readApiVariables('prod')).toMatchObject({
      SENTRY_DSN: PROD_ERROR_REPORTING.dsn,
      SENTRY_RELEASE: PROD_ERROR_REPORTING.release,
      NODE_OPTIONS: '--enable-source-maps',
    });
    expect(readApiVariables('preview')).not.toHaveProperty('SENTRY_DSN');
    expect(readApiVariables('preview')).not.toHaveProperty('SENTRY_RELEASE');
    expect(readApiVariables('preview')).not.toHaveProperty('NODE_OPTIONS');
  });

  it('declares the custom prod domain alias on the CloudFront distribution', () => {
    const prodTemplate = synthAppStack('prod');
    prodTemplate.hasResourceProperties(
      'AWS::CloudFront::Distribution',
      Match.objectLike({
        DistributionConfig: Match.objectLike({
          Aliases: Match.arrayWith(['pragma-music.fr']),
        }),
      }),
    );
  });
});

const scheduleSchema = z.object({
  Properties: z.object({
    Target: z.object({
      Arn: z.object({ 'Fn::GetAtt': z.tuple([z.string(), z.literal('Arn')]) }),
      RoleArn: z.object({ 'Fn::GetAtt': z.tuple([z.string(), z.literal('Arn')]) }),
    }),
  }),
});

const rolePolicySchema = z.object({
  Properties: z.object({
    PolicyDocument: z.object({ Statement: z.array(z.unknown()) }),
    Roles: z.array(z.object({ Ref: z.string() })),
  }),
});

function readStreakReminderTarget(): { readonly functionId: string; readonly roleId: string } {
  const schedules = Object.values(synthAppStack('prod').findResources('AWS::Scheduler::Schedule'));
  const [schedule] = schedules.map((resource) => scheduleSchema.parse(resource));
  if (schedule === undefined) throw new Error('no schedule in the prod template');
  return {
    functionId: schedule.Properties.Target.Arn['Fn::GetAtt'][0],
    roleId: schedule.Properties.Target.RoleArn['Fn::GetAtt'][0],
  };
}

function readStatementsOfRole(roleId: string): unknown[] {
  return Object.values(synthAppStack('prod').findResources('AWS::IAM::Policy'))
    .map((resource) => rolePolicySchema.parse(resource).Properties)
    .filter((policy) => policy.Roles.some((role) => role.Ref === roleId))
    .flatMap((policy) => policy.PolicyDocument.Statement);
}

describe('pragma streak reminder schedule (ADR-2026-10-29T1139)', () => {
  beforeAll(() => {
    synthAppStack('prod');
    synthAppStack('preview');
  }, SYNTH_WARMUP_TIMEOUT_MILLISECONDS);

  it('invokes the API at 20:00 Paris time with the streak-reminder job, dropping a retry older than an hour', () => {
    const template = synthAppStack('prod');
    template.resourceCountIs('AWS::Scheduler::Schedule', 1);
    template.hasResourceProperties('AWS::Scheduler::Schedule', {
      ScheduleExpression: 'cron(0 20 * * ? *)',
      ScheduleExpressionTimezone: 'Europe/Paris',
      Target: {
        Input: JSON.stringify({ job: 'streak-reminder' }),
        RetryPolicy: { MaximumEventAgeInSeconds: 3600, MaximumRetryAttempts: 2 },
      },
    });
    expect(readStreakReminderTarget().functionId).toMatch(/^AppApiFn/);
  });

  it('lets the scheduler role invoke the API function and nothing else', () => {
    const { functionId, roleId } = readStreakReminderTarget();
    const functionArn = { 'Fn::GetAtt': [functionId, 'Arn'] };
    expect(readStatementsOfRole(roleId)).toEqual([
      {
        Action: 'lambda:InvokeFunction',
        Effect: 'Allow',
        Resource: [functionArn, { 'Fn::Join': ['', [functionArn, ':*']] }],
      },
    ]);
  });

  it('schedules nothing on a preview, which holds no push subscription', () => {
    synthAppStack('preview').resourceCountIs('AWS::Scheduler::Schedule', 0);
  });
});

function readFunctionVariables(stage: 'prod' | 'preview', logicalIdFragment: string) {
  const functions = synthAppStack(stage).findResources('AWS::Lambda::Function');
  const found = Object.entries(functions).find(([logicalId]) =>
    logicalId.includes(logicalIdFragment),
  )?.[1];
  return found === undefined ? {} : readEnvVars(found);
}

describe('pragma live invalidation channel (ADR-2026-09-19T2140)', () => {
  beforeAll(() => {
    synthAppStack('prod');
    synthAppStack('preview');
  }, SYNTH_WARMUP_TIMEOUT_MILLISECONDS);

  it('declares one WebSocket API per stage, named after the stage', () => {
    const expectedNames = { prod: 'pragma-prod-websocket', preview: 'pragma-preview-websocket' };
    for (const stage of ['prod', 'preview'] as const) {
      synthAppStack(stage).hasResourceProperties(
        'AWS::ApiGatewayV2::Api',
        Match.objectLike({ Name: expectedNames[stage], ProtocolType: 'WEBSOCKET' }),
      );
    }
  });

  it('names the WebSocket stage after the pull request on a preview', () => {
    synthAppStack('preview').hasResourceProperties(
      'AWS::ApiGatewayV2::Stage',
      Match.objectLike({ StageName: 'preview-pr-1' }),
    );
    synthAppStack('prod').hasResourceProperties(
      'AWS::ApiGatewayV2::Stage',
      Match.objectLike({ StageName: 'prod' }),
    );
  });

  it('hands the HTTP API the address it posts to and the one it gives the browser', () => {
    for (const stage of ['prod', 'preview'] as const) {
      expect(readApiVariables(stage)).toHaveProperty('WEBSOCKET_CALLBACK_URL');
      expect(readApiVariables(stage)).toHaveProperty('WEBSOCKET_CLIENT_URL');
    }
  });

  it('gives the WebSocket handler the schema it writes a connection row into', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const variables = readFunctionVariables(stage, WEBSOCKET_FUNCTION_LOGICAL_ID_FRAGMENT);
      expect(variables).toHaveProperty('DSQL_ENDPOINT');
      expect(variables).toHaveProperty('DSQL_ROLE');
      expect(variables.DSQL_SCHEMA).toBe(stage === 'prod' ? 'prod' : 'pr_1');
    }
  });

  it('lets the HTTP API post to connections, because broadcasting is its job', () => {
    const policies = synthAppStack('prod').findResources('AWS::IAM::Policy');
    const statements = Object.values(policies).flatMap(
      (policy) => policyStatementSchema.parse(policy).Properties.PolicyDocument.Statement,
    );
    expect(statements.some((statement) => statement.Action === MANAGE_CONNECTIONS_ACTION)).toBe(
      true,
    );
  });

  it('grants the WebSocket handler its own connection to the cluster', () => {
    const policies = synthAppStack('prod').findResources('AWS::IAM::Policy');
    const grantedRoles = Object.values(policies)
      .map((policy) => rolePolicySchema.parse(policy).Properties)
      .filter((policy) => JSON.stringify(policy.PolicyDocument).includes(DSQL_CONNECT_ACTION))
      .flatMap((policy) => policy.Roles.map((role) => role.Ref));
    expect(grantedRoles.some((role) => role.includes(WEBSOCKET_FUNCTION_LOGICAL_ID_FRAGMENT))).toBe(
      true,
    );
  });
});
