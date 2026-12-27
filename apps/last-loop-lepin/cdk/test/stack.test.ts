/**
 * @vitest-environment node
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DsqlClusterStack } from '@borso/infra';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { getTableName } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  authAccountTable,
  authSessionTable,
  authSigningSecretTable,
  authVerificationTable,
} from '@borso/shared/account-handling/account-handling-schema';
import {
  accountSessionsTable,
  accountsTable,
  authUserTable,
  passwordCredentialsTable,
  passwordResetRequestsTable,
  passwordSignInFailuresTable,
} from '../../api/src/auth/auth.schema';
import {
  editionParticipantClaimsTable,
  paymentReferenceClaimsTable,
  shotgunRequestsTable,
  teamMembersTable,
  teamsTable,
  waiverAcceptancesTable,
} from '../../api/src/registration/registration.schema';
import {
  followsTable,
  notificationDeliveriesTable,
  pushSubscriptionsTable,
  vapidKeyPairTable,
} from '../../api/src/notifications/notifications.schema';
import { buildLastLoopLepinAppStack } from '../lib/stack.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(HERE, '..', '..');
const FAKE_ASSETS_DIR = path.join(WORKSPACE_ROOT, 'site');
const FAKE_API_ENTRY = path.join(WORKSPACE_ROOT, 'api', 'src', 'main.ts');
const FAKE_MIGRATIONS_DIR = path.join(WORKSPACE_ROOT, 'api', 'src', 'database', 'migrations');
const PREVIEW_PR_NUMBER = 1;
const PROD_ERROR_REPORTING = {
  dsn: 'https://public-key@o1.ingest.de.sentry.io/2',
  release: '0123abcd',
};

const PROD_SIGN_IN = {
  googleClientId: 'prod-client.apps.googleusercontent.com',
  organiserBootstrapEmails: 'first.organiser@example.fr',
};
const ACCOUNT_TABLE_NAMES = [
  accountsTable,
  accountSessionsTable,
  passwordCredentialsTable,
  passwordSignInFailuresTable,
  passwordResetRequestsTable,
  authUserTable,
  authSessionTable,
  authAccountTable,
  authVerificationTable,
  authSigningSecretTable,
].map(getTableName);
const REGISTRATION_TABLE_NAMES = [
  editionParticipantClaimsTable,
  shotgunRequestsTable,
  paymentReferenceClaimsTable,
  teamsTable,
  teamMembersTable,
  waiverAcceptancesTable,
].map(getTableName);

const PUSH_TABLE_NAMES = [
  pushSubscriptionsTable,
  followsTable,
  notificationDeliveriesTable,
  vapidKeyPairTable,
].map(getTableName);

const PERSONAL_PUSH_TABLE_NAMES = [pushSubscriptionsTable, followsTable, vapidKeyPairTable].map(
  getTableName,
);

const SYNTH_WARMUP_TIMEOUT_MILLISECONDS = 300_000;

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
  const env = { account: '123456789012', region: 'eu-west-3' };
  const clusterStack = new DsqlClusterStack(app, 'last-loop-lepin-cluster', {
    app: 'last-loop-lepin',
    env,
  });
  const stack = new Stack(app, stage === 'prod' ? 'last-loop-lepin-prod' : 'last-loop-lepin-pr-1', {
    env,
  });
  buildLastLoopLepinAppStack({
    scope: stack,
    stage,
    ...(stage === 'preview' ? { prNumber: PREVIEW_PR_NUMBER } : {}),
    domainName: stage === 'prod' ? 'last-loop-lepin.borso.fr' : undefined,
    assetsPath: FAKE_ASSETS_DIR,
    apiEntry: FAKE_API_ENTRY,
    migrationsPath: FAKE_MIGRATIONS_DIR,
    cluster: clusterStack.cluster,
    ...(stage === 'prod' ? { errorReporting: PROD_ERROR_REPORTING, ...PROD_SIGN_IN } : {}),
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

function readApiVariables(stage: 'prod' | 'preview'): Record<string, unknown> {
  const functions = synthAppStack(stage).findResources('AWS::Lambda::Function');
  const apiFunction = Object.entries(functions).find(([logicalId]) =>
    logicalId.includes('AppApiFn'),
  )?.[1];
  return apiFunction === undefined ? {} : readEnvVars(apiFunction);
}

const policySchema = z.object({
  Properties: z.object({ PolicyDocument: z.object({ Statement: z.array(z.unknown()) }) }),
});

function listPolicyStatements(template: Template): readonly unknown[] {
  return Object.values(template.findResources('AWS::IAM::Policy')).flatMap(
    (policy) => policySchema.parse(policy).Properties.PolicyDocument.Statement,
  );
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

function readPreviewClone(template: Template): Record<string, unknown> {
  for (const resource of Object.values(
    template.findResources('AWS::CloudFormation::CustomResource'),
  )) {
    const properties: unknown = resource.Properties;
    if (typeof properties !== 'object' || properties === null) continue;
    if (!('cloneFromSchema' in properties)) continue;
    const clone: unknown = properties.cloneFromSchema;
    return typeof clone === 'object' && clone !== null ? { ...clone } : {};
  }
  return {};
}

function buildBareAppStack(
  stage: 'prod' | 'preview',
  signIn: { googleClientId?: string; organiserBootstrapEmails?: string },
): Record<string, unknown> {
  const app = new App();
  const env = { account: '123456789012', region: 'eu-west-3' };
  const clusterStack = new DsqlClusterStack(app, 'last-loop-lepin-cluster', {
    app: 'last-loop-lepin',
    env,
  });
  const stack = new Stack(app, 'last-loop-lepin-prod', { env });
  buildLastLoopLepinAppStack({
    scope: stack,
    stage,
    ...(stage === 'preview' ? { prNumber: PREVIEW_PR_NUMBER } : {}),
    domainName: stage === 'prod' ? 'last-loop-lepin.borso.fr' : undefined,
    assetsPath: FAKE_ASSETS_DIR,
    apiEntry: FAKE_API_ENTRY,
    migrationsPath: FAKE_MIGRATIONS_DIR,
    cluster: clusterStack.cluster,
    ...signIn,
  });
  const functions = Template.fromStack(stack).findResources('AWS::Lambda::Function');
  const apiFunction = Object.entries(functions).find(([logicalId]) =>
    logicalId.includes('AppApiFn'),
  )?.[1];
  return apiFunction === undefined ? {} : readEnvVars(apiFunction);
}

describe('last-loop-lepin read-only agent access (ADR-2026-10-25T0054)', () => {
  beforeAll(() => {
    synthAppStack('prod');
    synthAppStack('preview');
  }, SYNTH_WARMUP_TIMEOUT_MILLISECONDS);

  it('maps the AI-Dev-ReadOnly user to a SELECT-only role on prod', () => {
    expect(JSON.stringify(readSchemaReader(synthAppStack('prod')))).toContain(
      ':iam::123456789012:user/AI-Dev-ReadOnly',
    );
  });

  it('keeps the reader off the old PIN tables, the accounts, their sessions and passwords, the push devices and the key pair', () => {
    expect(readSchemaReaderBlocklist(synthAppStack('prod'))).toStrictEqual([
      'admin_credentials',
      'admin_sessions',
      'auth_attempts',
      ...ACCOUNT_TABLE_NAMES,
      ...PERSONAL_PUSH_TABLE_NAMES,
    ]);
  });

  it('maps no reader on a preview, which holds a copy of prod and nothing more', () => {
    expect(readSchemaReader(synthAppStack('preview'))).toBeUndefined();
  });
});

describe('last-loop-lepin app stack', () => {
  beforeAll(() => {
    synthAppStack('prod');
    synthAppStack('preview');
  }, SYNTH_WARMUP_TIMEOUT_MILLISECONDS);

  it('mounts the test-seed endpoint flag only on non-prod stacks', () => {
    const prodTemplate = synthAppStack('prod');
    const previewTemplate = synthAppStack('preview');

    const prodFunctions = prodTemplate.findResources('AWS::Lambda::Function');
    for (const lambdaFunction of Object.values(prodFunctions)) {
      expect(readEnvVars(lambdaFunction)).not.toHaveProperty('ALLOW_TEST_SEED');
    }

    const previewFunctions = previewTemplate.findResources('AWS::Lambda::Function');
    const flaggedFunctions = Object.values(previewFunctions).filter(
      (lambdaFunction) => 'ALLOW_TEST_SEED' in readEnvVars(lambdaFunction),
    );
    expect(flaggedFunctions.length).toBeGreaterThan(0);
  });

  it('declares the photos S3 bucket with the expected name shape', () => {
    const prodTemplate = synthAppStack('prod');
    prodTemplate.hasResourceProperties(
      'AWS::S3::Bucket',
      Match.objectLike({ BucketName: 'last-loop-lepin-prod-photos' }),
    );
  });

  it('drops PIN_HASH and JWT_SECRET env vars — admin auth lives in the DB now', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const template = synthAppStack(stage);
      const functions = template.findResources('AWS::Lambda::Function');
      const apiFunction = Object.entries(functions).find(([logicalId]) =>
        logicalId.includes('AppApiFn'),
      )?.[1];
      expect(apiFunction, `api function not found in ${stage} template`).toBeDefined();
      const variables = apiFunction === undefined ? {} : readEnvVars(apiFunction);
      expect(variables).not.toHaveProperty('PIN_HASH');
      expect(variables).not.toHaveProperty('JWT_SECRET');
    }

    for (const stage of ['prod', 'preview'] as const) {
      synthAppStack(stage).resourceCountIs('AWS::SecretsManager::Secret', 0);
    }
  });

  it('injects ALLOWED_ORIGIN on the API Lambda — prod=apex, preview=per-PR host', () => {
    const prodVars = (() => {
      const lambdaFunction = Object.entries(
        synthAppStack('prod').findResources('AWS::Lambda::Function'),
      ).find(([logicalId]) => logicalId.includes('AppApiFn'))?.[1];
      return lambdaFunction === undefined ? {} : readEnvVars(lambdaFunction);
    })();
    expect(prodVars.ALLOWED_ORIGIN).toBe('https://last-loop-lepin.borso.fr');

    const previewVars = (() => {
      const lambdaFunction = Object.entries(
        synthAppStack('preview').findResources('AWS::Lambda::Function'),
      ).find(([logicalId]) => logicalId.includes('AppApiFn'))?.[1];
      return lambdaFunction === undefined ? {} : readEnvVars(lambdaFunction);
    })();
    expect(previewVars.ALLOWED_ORIGIN).toBe('https://last-loop-lepin-pr-1.preview.borso.fr');
  });

  it('names the sender of account e-mails and lets the API send from that identity only, on every stage', () => {
    for (const stage of ['prod', 'preview'] as const) {
      expect(readApiVariables(stage)).toMatchObject({
        ACCOUNT_EMAIL_ADDRESS: 'compte@last-loop-lepin.borso.fr',
      });
      const emailStatements = listPolicyStatements(synthAppStack(stage)).filter((statement) =>
        JSON.stringify(statement).includes('ses:'),
      );
      expect(emailStatements).toEqual([
        {
          Action: 'ses:SendEmail',
          Effect: 'Allow',
          Resource: 'arn:aws:ses:eu-west-3:123456789012:identity/last-loop-lepin.borso.fr',
        },
      ]);
    }
  });

  it('uses the custom prod domain for the cloudfront distribution', () => {
    const prodTemplate = synthAppStack('prod');
    prodTemplate.hasResourceProperties(
      'AWS::CloudFront::Distribution',
      Match.objectLike({
        DistributionConfig: Match.objectLike({
          Aliases: Match.arrayWith(['last-loop-lepin.borso.fr']),
        }),
      }),
    );
  });

  it('provisions a PhotosCdn distribution on prod (photos-cdn.borso.fr)', () => {
    const prodTemplate = synthAppStack('prod');
    prodTemplate.hasResourceProperties(
      'AWS::CloudFront::Distribution',
      Match.objectLike({
        DistributionConfig: Match.objectLike({
          Aliases: ['photos-cdn.borso.fr'],
        }),
      }),
    );
  });

  it('refuses a non-production stage with no PR number instead of naming a pr-0 host', () => {
    const app = new App();
    const env = { account: '123456789012', region: 'eu-west-3' };
    const clusterStack = new DsqlClusterStack(app, 'last-loop-lepin-cluster', {
      app: 'last-loop-lepin',
      env,
    });
    const stack = new Stack(app, 'last-loop-lepin-pr-1', { env });

    expect(() =>
      buildLastLoopLepinAppStack({
        scope: stack,
        stage: 'preview',
        domainName: undefined,
        assetsPath: FAKE_ASSETS_DIR,
        apiEntry: FAKE_API_ENTRY,
        migrationsPath: FAKE_MIGRATIONS_DIR,
        cluster: clusterStack.cluster,
      }),
    ).toThrow('last-loop-lepin: a non-production stage requires prNumber.');
  });

  it('provisions a per-PR PhotosCdn distribution on preview', () => {
    const previewTemplate = synthAppStack('preview');
    previewTemplate.hasResourceProperties(
      'AWS::CloudFront::Distribution',
      Match.objectLike({
        DistributionConfig: Match.objectLike({
          Aliases: ['last-loop-lepin-pr-1-photos.preview.borso.fr'],
        }),
      }),
    );
  });

  it('injects PHOTOS_CDN_HOST env var on the API Lambda for every stage', () => {
    for (const stage of ['prod', 'preview'] as const) {
      const template = synthAppStack(stage);
      const functions = template.findResources('AWS::Lambda::Function');
      const apiFunction = Object.entries(functions).find(([logicalId]) =>
        logicalId.includes('AppApiFn'),
      )?.[1];
      expect(apiFunction, `api function not found in ${stage} template`).toBeDefined();
      const variables = apiFunction === undefined ? {} : readEnvVars(apiFunction);
      expect(variables).toHaveProperty('PHOTOS_CDN_HOST');
    }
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

  it('hands prod the Google client id and the organiser bootstrap emails from its settings', () => {
    expect(readApiVariables('prod')).toMatchObject({
      GOOGLE_CLIENT_ID: PROD_SIGN_IN.googleClientId,
      ORGANISER_BOOTSTRAP_EMAILS: PROD_SIGN_IN.organiserBootstrapEmails,
    });
  });

  it('synthesizes prod without Google sign-in when no client id or first organiser is set', () => {
    const variables = buildBareAppStack('prod', {});
    expect(variables).not.toEqual({});
    expect(variables).not.toHaveProperty('GOOGLE_CLIENT_ID');
    expect(variables).not.toHaveProperty('ORGANISER_BOOTSTRAP_EMAILS');
  });

  it('makes the test organiser the bootstrap organiser of a preview with no settings', () => {
    expect(readApiVariables('preview')).toMatchObject({
      ORGANISER_BOOTSTRAP_EMAILS: 'organiser@last-loop-lepin.test',
    });
    expect(readApiVariables('preview')).not.toHaveProperty('GOOGLE_CLIENT_ID');
  });

  it('passes a preview the client id and organisers it is given, beside the test organiser', () => {
    expect(
      buildBareAppStack('preview', {
        googleClientId: 'preview-client.apps.googleusercontent.com',
        organiserBootstrapEmails: 'someone@example.fr',
      }),
    ).toMatchObject({
      GOOGLE_CLIENT_ID: 'preview-client.apps.googleusercontent.com',
      ORGANISER_BOOTSTRAP_EMAILS: 'organiser@last-loop-lepin.test,someone@example.fr',
    });
  });

  it('keeps accounts, sessions, registrations, push devices, the key pair and the payee details out of a preview clone', () => {
    const clone = readPreviewClone(synthAppStack('preview'));
    expect(clone.tableBlocklist).toEqual(expect.arrayContaining(ACCOUNT_TABLE_NAMES));
    expect(clone.tableBlocklist).toEqual(expect.arrayContaining(REGISTRATION_TABLE_NAMES));
    expect(clone.tableBlocklist).toEqual(expect.arrayContaining(PUSH_TABLE_NAMES));
    expect(clone.columnsToNullify).toMatchObject({
      edition_settings: ['payee_iban', 'wero_handle'],
    });
  });
});

const scheduleTargetSchema = z.object({
  Properties: z.object({
    Target: z.object({
      Arn: z.object({ 'Fn::GetAtt': z.tuple([z.string(), z.literal('Arn')]) }),
    }),
  }),
});

describe('last-loop-lepin registration sweep schedule', () => {
  beforeAll(() => {
    synthAppStack('prod');
    synthAppStack('preview');
  }, SYNTH_WARMUP_TIMEOUT_MILLISECONDS);

  it('invokes the API every minute with the registration-sweep job, and never retries a missed minute', () => {
    const template = synthAppStack('prod');
    template.resourceCountIs('AWS::Scheduler::Schedule', 1);
    template.hasResourceProperties('AWS::Scheduler::Schedule', {
      ScheduleExpression: 'rate(1 minute)',
      Target: {
        Input: JSON.stringify({ job: 'registration-sweep' }),
        RetryPolicy: Match.objectLike({ MaximumRetryAttempts: 0 }),
      },
    });
    const [schedule] = Object.values(template.findResources('AWS::Scheduler::Schedule')).map(
      (resource) => scheduleTargetSchema.parse(resource),
    );
    expect(schedule?.Properties.Target.Arn['Fn::GetAtt'][0]).toMatch(/^AppApiFn/);
  });

  it('schedules nothing on a preview, whose deadlines outlive it', () => {
    synthAppStack('preview').resourceCountIs('AWS::Scheduler::Schedule', 0);
  });
});
