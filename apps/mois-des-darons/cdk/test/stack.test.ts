/**
 * @vitest-environment node
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DsqlClusterStack } from '@borso/infra';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildMoisDesDaronsAppStack } from '../lib/stack.js';

type TestedStage = 'prod' | 'preview';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(HERE, '..', '..');
const FAKE_ASSETS_DIR = path.join(WORKSPACE_ROOT, 'site');
const API_ENTRY = path.join(WORKSPACE_ROOT, 'api', 'src', 'main.ts');
const MIGRATIONS_DIR = path.join(WORKSPACE_ROOT, 'api', 'src', 'database', 'migrations');
const PREVIEW_PR_NUMBER = 1;
const PROD_DOMAIN = 'mois-des-darons.borso.fr';
const ACCOUNT = '123456789012';
const STAGES: readonly TestedStage[] = ['prod', 'preview'];
const PHOTOS_BUCKET_BY_STAGE = {
  prod: `mois-des-darons-prod-photos-${ACCOUNT}`,
  preview: `mois-des-darons-preview-photos-1-${ACCOUNT}`,
};
const SITE_ORIGIN_BY_STAGE = {
  prod: `https://${PROD_DOMAIN}`,
  preview: 'https://mois-des-darons-pr-1.preview.borso.fr',
};
const PROD_ERROR_REPORTING = {
  dsn: 'https://public-key@o1.ingest.de.sentry.io/2',
  release: '0123abcd',
};

const SYNTH_WARMUP_TIMEOUT_MILLISECONDS = 300_000;

const apiFunctionSchema = z.object({
  Properties: z.object({
    Environment: z.object({ Variables: z.record(z.string(), z.unknown()) }),
  }),
});

const policySchema = z.object({
  Properties: z.object({
    PolicyDocument: z.object({
      Statement: z.array(z.object({ Action: z.unknown(), Resource: z.unknown() })),
    }),
  }),
});

const readerSchema = z.object({
  readerPrincipalArns: z.array(z.unknown()),
  readerTableBlocklist: z.array(z.string()),
});

const templateByStage = new Map<TestedStage, Template>();

// @FollowsBlueprint test-cdk-synth
function synthAppStack(stage: TestedStage): Template {
  const cached = templateByStage.get(stage);
  if (cached !== undefined) return cached;
  const synthesized = buildAppStackTemplate(stage);
  templateByStage.set(stage, synthesized);
  return synthesized;
}

function buildAppStackTemplate(stage: TestedStage): Template {
  const app = new App();
  const env = { account: ACCOUNT, region: 'eu-west-3' };
  const clusterStack = new DsqlClusterStack(app, 'mois-des-darons-cluster', {
    app: 'mois-des-darons',
    env,
  });
  const stack = new Stack(app, stage === 'prod' ? 'mois-des-darons-prod' : 'mois-des-darons-pr-1', {
    env,
  });
  buildMoisDesDaronsAppStack({
    scope: stack,
    stage,
    ...(stage === 'preview' ? { prNumber: PREVIEW_PR_NUMBER } : {}),
    domainName: stage === 'prod' ? PROD_DOMAIN : undefined,
    assetsPath: FAKE_ASSETS_DIR,
    apiEntry: API_ENTRY,
    migrationsPath: MIGRATIONS_DIR,
    cluster: clusterStack.cluster,
    ...(stage === 'prod' ? { errorReporting: PROD_ERROR_REPORTING } : {}),
  });
  return Template.fromStack(stack);
}

function readApiVariables(stage: TestedStage): Record<string, unknown> {
  const apiFunctions = Object.entries(
    synthAppStack(stage).findResources('AWS::Lambda::Function'),
  ).filter(([logicalId]) => logicalId.includes('AppApiFn'));
  expect(apiFunctions).toHaveLength(1);
  return apiFunctionSchema.parse(apiFunctions[0]?.[1]).Properties.Environment.Variables;
}

function listReaders(stage: TestedStage): readonly z.infer<typeof readerSchema>[] {
  return Object.values(
    synthAppStack(stage).findResources('AWS::CloudFormation::CustomResource'),
  ).flatMap((resource) => {
    const reader = readerSchema.safeParse(resource.Properties);
    return reader.success ? [reader.data] : [];
  });
}

function listMigratedTables(): readonly string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .flatMap((name) => [
      ...readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8').matchAll(/CREATE TABLE "(\w+)"/gu),
    ])
    .flatMap(([, table]) => table ?? []);
}

function listParameterGrants(stage: TestedStage): readonly unknown[] {
  return Object.values(synthAppStack(stage).findResources('AWS::IAM::Policy'))
    .flatMap((policy) => policySchema.parse(policy).Properties.PolicyDocument.Statement)
    .filter((statement) => JSON.stringify(statement.Action).includes('ssm:'));
}

describe('mois-des-darons app stack', () => {
  beforeAll(() => {
    synthAppStack('prod');
    synthAppStack('preview');
  }, SYNTH_WARMUP_TIMEOUT_MILLISECONDS);

  it('serves prod from a bucket named after the account, since the short name may belong to someone else', () => {
    synthAppStack('prod').hasResourceProperties(
      'AWS::S3::Bucket',
      Match.objectLike({ BucketName: `mois-des-darons-prod-${ACCOUNT}` }),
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

  it('hands the API function the cluster endpoint, its stage schema and its role', () => {
    for (const stage of STAGES) {
      const variables = readApiVariables(stage);
      expect(variables).toHaveProperty('DSQL_ENDPOINT');
      expect(variables).toHaveProperty('DSQL_ROLE');
      expect(variables.DSQL_SCHEMA).toBe(stage === 'prod' ? 'prod' : 'pr_1');
    }
  });

  it('fills a preview from its migrations alone, never from a copy of production', () => {
    for (const stage of STAGES) {
      const template = JSON.stringify(synthAppStack(stage).toJSON());
      expect(template).toContain('"schemaName"');
      expect(template).not.toContain('cloneFromSchema');
    }
  });

  it('keeps the photos of each stage in a private bucket the API alone hands out', () => {
    for (const stage of STAGES) {
      synthAppStack(stage).hasResourceProperties(
        'AWS::S3::Bucket',
        Match.objectLike({
          BucketName: PHOTOS_BUCKET_BY_STAGE[stage],
          PublicAccessBlockConfiguration: {
            BlockPublicAcls: true,
            BlockPublicPolicy: true,
            IgnorePublicAcls: true,
            RestrictPublicBuckets: true,
          },
        }),
      );
      expect(readApiVariables(stage)).toHaveProperty('PHOTOS_BUCKET');
    }
  });

  it('accepts a photo upload from the site of the same stage only', () => {
    for (const stage of STAGES) {
      synthAppStack(stage).hasResourceProperties(
        'AWS::S3::Bucket',
        Match.objectLike({
          BucketName: PHOTOS_BUCKET_BY_STAGE[stage],
          CorsConfiguration: {
            CorsRules: [
              Match.objectLike({
                AllowedMethods: ['PUT'],
                AllowedOrigins: [SITE_ORIGIN_BY_STAGE[stage]],
              }),
            ],
          },
        }),
      );
    }
  });

  it('keeps the photos when the prod stack goes, and deletes them with a preview', () => {
    const deletionPolicyByStage = { prod: 'Retain', preview: 'Delete' };
    for (const stage of STAGES) {
      synthAppStack(stage).hasResource('AWS::S3::Bucket', {
        Properties: Match.objectLike({ BucketName: PHOTOS_BUCKET_BY_STAGE[stage] }),
        DeletionPolicy: deletionPolicyByStage[stage],
      });
    }
    synthAppStack('preview').resourceCountIs('Custom::S3AutoDeleteObjects', 1);
  });

  it('lets the API write and read photos', () => {
    for (const stage of STAGES) {
      synthAppStack(stage).hasResourceProperties(
        'AWS::IAM::Policy',
        Match.objectLike({
          PolicyDocument: Match.objectLike({
            Statement: Match.arrayWith([
              Match.objectLike({ Action: Match.arrayWith(['s3:PutObject']), Effect: 'Allow' }),
              Match.objectLike({ Action: Match.arrayWith(['s3:GetObject*']), Effect: 'Allow' }),
            ]),
          }),
        }),
      );
    }
  });

  it('names the first admin by a parameter in production and by an invented pseudo on a preview', () => {
    const production = readApiVariables('prod');
    expect(production.FIRST_ADMIN_PARAMETER).toBe('/mois-des-darons/first-admin-pseudo');
    expect(production).not.toHaveProperty('FIRST_ADMIN_PSEUDO');
    const preview = readApiVariables('preview');
    expect(preview.FIRST_ADMIN_PSEUDO).toBe('Grand Daron');
    expect(preview).not.toHaveProperty('FIRST_ADMIN_PARAMETER');
  });

  it('lets the production API read that one parameter, and a preview none', () => {
    const [grant, ...others] = listParameterGrants('prod');
    expect(others).toEqual([]);
    expect(grant).toMatchObject({ Action: 'ssm:GetParameter' });
    expect(JSON.stringify(grant)).toContain(':parameter/mois-des-darons/first-admin-pseudo"');
    expect(listParameterGrants('preview')).toEqual([]);
  });

  it('opens the test routes on a preview and never in production', () => {
    expect(readApiVariables('preview').ALLOW_TEST_SEED).toBe('1');
    expect(JSON.stringify(synthAppStack('prod').toJSON())).not.toContain('ALLOW_TEST_SEED');
  });

  it('tells the API which origin issues assistant tokens and which serves the consent page', () => {
    expect(readApiVariables('prod')).toMatchObject({
      OAUTH_ISSUER: SITE_ORIGIN_BY_STAGE.prod,
      OAUTH_CONSENT_ORIGIN: SITE_ORIGIN_BY_STAGE.prod,
    });
    expect(readApiVariables('preview')).toMatchObject({
      OAUTH_ISSUER: 'https://mois-des-darons-pr-1-api.preview.borso.fr',
      OAUTH_CONSENT_ORIGIN: SITE_ORIGIN_BY_STAGE.preview,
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
          ].map((pathPattern) => Match.objectLike({ PathPattern: pathPattern })),
        }),
      }),
    );
  });

  it('hands the API the error reporting project and release only when one is configured', () => {
    expect(readApiVariables('prod')).toMatchObject({
      SENTRY_DSN: PROD_ERROR_REPORTING.dsn,
      SENTRY_RELEASE: PROD_ERROR_REPORTING.release,
    });
    const preview = readApiVariables('preview');
    expect(preview).not.toHaveProperty('SENTRY_DSN');
    expect(preview).not.toHaveProperty('SENTRY_RELEASE');
  });

  it('maps the read-only agent user on production, and nobody on a preview', () => {
    const [reader, ...others] = listReaders('prod');
    expect(others).toEqual([]);
    expect(JSON.stringify(reader?.readerPrincipalArns)).toContain(
      `:iam::${ACCOUNT}:user/AI-Dev-ReadOnly`,
    );
    expect(listReaders('preview')).toEqual([]);
  });

  it('opens to that user the tables that hold no secret and no sign-in, and none added since', () => {
    const hidden = new Set(listReaders('prod').flatMap((reader) => reader.readerTableBlocklist));
    expect(
      listMigratedTables()
        .filter((table) => !hidden.has(table))
        .toSorted(),
    ).toEqual([
      'auth_oauth_client_assertion',
      'auth_oauth_client_resource',
      'auth_oauth_consent',
      'auth_oauth_resource',
      'auth_user',
      'member_task',
      'success',
      'task',
      'task_vote',
    ]);
  });

  it('declares no secret and nothing that runs on a schedule', () => {
    for (const stage of STAGES) {
      const template = synthAppStack(stage);
      template.resourceCountIs('AWS::SecretsManager::Secret', 0);
      template.resourceCountIs('AWS::Scheduler::Schedule', 0);
      template.resourceCountIs('AWS::Events::Rule', 0);
    }
  });
});
