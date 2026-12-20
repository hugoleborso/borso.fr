import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { Certificate } from 'aws-cdk-lib/aws-certificatemanager';
import { HostedZone } from 'aws-cdk-lib/aws-route53';
import { describe, expect, it } from 'vitest';
import { DsqlClusterStack } from '../../src/constructs/dsql-cluster-stack.js';
import { PreviewableApp } from '../../src/constructs/previewable-app.js';
import { ORIGIN_VERIFY_ENVIRONMENT_VARIABLE } from '../../src/internal/client-address.js';
import { isObject, resourcesOfType, TEST_ENV as ENV } from './helpers/template.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENTRY = path.join(HERE, 'fixtures', 'handler.ts');
const MIGRATIONS = path.join(HERE, 'fixtures', 'migrations');

function readEnvironmentVariables(resource: unknown): Record<string, unknown> | null {
  if (!isObject(resource)) return null;
  const properties = resource.Properties;
  if (!isObject(properties)) return null;
  const environment = properties.Environment;
  if (!isObject(environment)) return null;
  const variables = environment.Variables;
  return isObject(variables) ? variables : null;
}

function hasOriginVerifySecret(resource: unknown): boolean {
  const variables = readEnvironmentVariables(resource);
  return variables !== null && ORIGIN_VERIFY_ENVIRONMENT_VARIABLE in variables;
}

function hasTestSeedFlag(resource: unknown): boolean {
  if (!isObject(resource)) return false;
  const properties = resource.Properties;
  if (!isObject(properties)) return false;
  const environment = properties.Environment;
  if (!isObject(environment)) return false;
  const variables = environment.Variables;
  return isObject(variables) && variables.ALLOW_TEST_SEED === '1';
}

interface Stacks {
  readonly app: App;
  readonly clusterStack: DsqlClusterStack;
  readonly stageStack: Stack;
}

function bootstrap(stageId: string): Stacks {
  const app = new App();
  const clusterStack = new DsqlClusterStack(app, 'test-app-cluster', {
    env: ENV,
    app: 'test-app',
  });
  const stageStack = new Stack(app, stageId, { env: ENV });
  return { app, clusterStack, stageStack };
}

function getProperties(resource: unknown): Record<string, unknown> | null {
  if (!isObject(resource)) return null;
  const properties = resource.Properties;
  return isObject(properties) ? properties : null;
}

// @FollowsBlueprint test-cdk-synth
describe('PreviewableApp (prod, full)', () => {
  const { clusterStack, stageStack } = bootstrap('S');
  new PreviewableApp(stageStack, 'App', {
    app: 'test-app',
    stage: 'prod',
    domainName: 'borsouvertures.borso.fr',
    frontend: { distPath: '.' },
    api: { entry: ENTRY, environment: { FOO: 'bar' }, extraPathPatterns: ['/mcp'] },
    database: { migrationsPath: MIGRATIONS, cluster: clusterStack.cluster },
  });
  const stageTpl = Template.fromStack(stageStack);
  const clusterTpl = Template.fromStack(clusterStack);

  it('puts the DSQL cluster in the dedicated cluster stack, not the stage stack', () => {
    clusterTpl.resourceCountIs('AWS::DSQL::Cluster', 1);
    stageTpl.resourceCountIs('AWS::DSQL::Cluster', 0);
  });

  it('tells the API which database role to sign in as', () => {
    stageTpl.hasResourceProperties('AWS::Lambda::Function', {
      Environment: { Variables: { DSQL_SCHEMA: 'prod', DSQL_ROLE: 'api_prod' } },
    });
  });

  it('starts the API function only after its migrations have run', () => {
    const [schemaLogicalId] = Object.keys(
      stageTpl.findResources('AWS::CloudFormation::CustomResource'),
    );
    const apiFunctions = Object.entries(stageTpl.findResources('AWS::Lambda::Function')).filter(
      ([logicalId]) => logicalId.startsWith('AppApiFn'),
    );

    expect(apiFunctions).toHaveLength(1);
    expect(apiFunctions[0]?.[1].DependsOn).toContain(schemaLogicalId);
  });

  it('publishes the cluster ARN/endpoint SSM params from the cluster stack', () => {
    clusterTpl.hasResourceProperties('AWS::SSM::Parameter', {
      Name: '/borso/test-app/dsql-cluster-arn',
    });
  });

  it('creates the static distribution + Lambda + schema custom resource in the stage stack', () => {
    stageTpl.resourceCountIs('AWS::CloudFront::Distribution', 1);
    expect(resourcesOfType(stageTpl, 'AWS::Lambda::Function').length).toBeGreaterThanOrEqual(2);
    stageTpl.resourceCountIs('AWS::CloudFormation::CustomResource', 1);
  });

  it('wires SPA fallback on the static distribution (direct nav to /r/<slug> loads index.html)', () => {
    stageTpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: {
        CustomErrorResponses: [
          {
            ErrorCode: 404,
            ResponsePagePath: '/index.html',
            ResponseCode: 200,
            ErrorCachingMinTTL: 300,
          },
        ],
      },
    });
  });

  it('emits Frontend, Api and Db outputs', () => {
    const outputs = stageTpl.toJSON().Outputs ?? {};
    const ids = Object.keys(outputs).join('|');
    expect(ids).toMatch(/FrontendUrl/);
    expect(ids).toMatch(/ApiUrl/);
    expect(ids).toMatch(/DbSchema/);
  });

  it('routes /api/* and the extra path patterns to the API, in that order', () => {
    stageTpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        CacheBehaviors: [
          Match.objectLike({ PathPattern: '/api/*' }),
          Match.objectLike({ PathPattern: '/mcp' }),
        ],
      }),
    });
  });

  it('never sets ALLOW_TEST_SEED on a prod Lambda', () => {
    const lambdas = resourcesOfType(stageTpl, 'AWS::Lambda::Function');
    expect(lambdas.some(hasTestSeedFlag)).toBe(false);
  });

  it('generates one origin-verify value and hands it to both CloudFront and the API', () => {
    stageTpl.resourceCountIs('AWS::SecretsManager::Secret', 0);
    stageTpl.resourceCountIs('Custom::OriginVerifyValue', 1);
    const lambdas = resourcesOfType(stageTpl, 'AWS::Lambda::Function');
    expect(lambdas.some(hasOriginVerifySecret)).toBe(true);
    stageTpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Origins: Match.arrayWith([
          Match.objectLike({
            OriginCustomHeaders: [Match.objectLike({ HeaderValue: Match.anyValue() })],
          }),
        ]),
      }),
    });
  });
});

const sharedClusterStacks = bootstrap('S');
new PreviewableApp(sharedClusterStacks.stageStack, 'App', {
  app: 'test-app',
  stage: 'preview',
  prNumber: 5,
  frontend: { distPath: '.' },
  database: { migrationsPath: MIGRATIONS, cluster: sharedClusterStacks.clusterStack.cluster },
});
const sharedClusterTemplate = Template.fromStack(sharedClusterStacks.stageStack);

const cloneStacks = bootstrap('C');
new PreviewableApp(cloneStacks.stageStack, 'App', {
  app: 'test-app',
  stage: 'preview',
  prNumber: 6,
  frontend: { distPath: '.' },
  database: {
    migrationsPath: MIGRATIONS,
    cluster: cloneStacks.clusterStack.cluster,
    cloneFromSchema: {
      sourceSchemaName: 'prod',
      tableBlocklist: ['admin_sessions'],
      columnsToNullify: { runners: ['photo_key'] },
    },
  },
});
const cloneTemplate = Template.fromStack(cloneStacks.stageStack);

const READER_USER_ARN = 'arn:aws:iam::123456789012:user/AI-Dev-ReadOnly';
const readerStacks = bootstrap('R');
new PreviewableApp(readerStacks.stageStack, 'App', {
  app: 'test-app',
  stage: 'preview',
  prNumber: 7,
  frontend: { distPath: '.' },
  database: {
    migrationsPath: MIGRATIONS,
    cluster: readerStacks.clusterStack.cluster,
    readerPrincipalArns: [READER_USER_ARN],
    readerTableBlocklist: ['hello'],
  },
});
const readerTemplate = Template.fromStack(readerStacks.stageStack);

const unblockedReaderStacks = bootstrap('U');
new PreviewableApp(unblockedReaderStacks.stageStack, 'App', {
  app: 'test-app',
  stage: 'preview',
  prNumber: 8,
  frontend: { distPath: '.' },
  database: {
    migrationsPath: MIGRATIONS,
    cluster: unblockedReaderStacks.clusterStack.cluster,
    readerPrincipalArns: [READER_USER_ARN],
  },
});
const unblockedReaderTemplate = Template.fromStack(unblockedReaderStacks.stageStack);

describe('PreviewableApp (preview with db)', () => {
  it('shares the cluster across stages via cross-stack reference, no SSM ceremony in stage stack', () => {
    sharedClusterTemplate.resourceCountIs('AWS::CloudFormation::CustomResource', 1);
    sharedClusterTemplate.resourceCountIs('AWS::DSQL::Cluster', 0);
  });

  it('forwards database.cloneFromSchema to the schema custom resource when set', () => {
    const customResources = cloneTemplate.findResources('AWS::CloudFormation::CustomResource');
    const schemaCustomResource = Object.values(customResources).find(
      (customResource) => getProperties(customResource)?.schemaName === 'pr_6',
    );
    expect(getProperties(schemaCustomResource)?.cloneFromSchema).toEqual({
      sourceSchemaName: 'prod',
      tableBlocklist: ['admin_sessions'],
      columnsToNullify: { runners: ['photo_key'] },
    });
  });
});

describe('PreviewableApp (database reader)', () => {
  it('forwards database.readerPrincipalArns to the schema custom resource', () => {
    const [schemaCustomResource] = Object.values(
      readerTemplate.findResources('AWS::CloudFormation::CustomResource'),
    );
    expect(getProperties(schemaCustomResource)?.readerRoleName).toBe('ai_reader_pr_7');
    expect(getProperties(schemaCustomResource)?.readerPrincipalArns).toContainEqual(
      READER_USER_ARN,
    );
    expect(getProperties(schemaCustomResource)?.readerTableBlocklist).toEqual(['hello']);
  });

  it('maps the reader function it creates into the same role, beside the IAM user', () => {
    const [schemaCustomResource] = Object.values(
      readerTemplate.findResources('AWS::CloudFormation::CustomResource'),
    );
    expect(getProperties(schemaCustomResource)?.readerPrincipalArns).toHaveLength(2);
    readerTemplate.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'test-app-pr-7-agent-reader',
    });
  });

  it('gives the reader function an empty blocklist when the application names no table', () => {
    unblockedReaderTemplate.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'test-app-pr-8-agent-reader',
      Environment: { Variables: Match.objectLike({ READER_TABLE_BLOCKLIST: '' }) },
    });
  });

  it('creates no reader function when the application lists no reader principal', () => {
    expect(
      Object.values(sharedClusterTemplate.findResources('AWS::Lambda::Function')).some(
        (lambdaFunction) => JSON.stringify(lambdaFunction).includes('agent-reader'),
      ),
    ).toBe(false);
  });

  it('sends no reader when the application lists none', () => {
    const [schemaCustomResource] = Object.values(
      sharedClusterTemplate.findResources('AWS::CloudFormation::CustomResource'),
    );
    expect(getProperties(schemaCustomResource)).not.toHaveProperty('readerRoleName');
  });
});

describe('PreviewableApp (prod, missing domainName + api)', () => {
  it('throws — CORS allow-list needs the prod hostname', () => {
    const { clusterStack, stageStack } = bootstrap('S');
    expect(() => {
      new PreviewableApp(stageStack, 'App', {
        app: 'test-app',
        stage: 'prod',
        frontend: { distPath: '.' },
        api: { entry: ENTRY },
        database: { migrationsPath: MIGRATIONS, cluster: clusterStack.cluster },
      });
    }).toThrow(/domainName is required for stage="prod"/);
  });
});

describe('PreviewableApp (preview with api → custom domain)', () => {
  const { clusterStack, stageStack } = bootstrap('S');
  new PreviewableApp(stageStack, 'App', {
    app: 'test-app',
    stage: 'preview',
    prNumber: 12,
    frontend: { distPath: '.' },
    api: { entry: ENTRY },
    database: { migrationsPath: MIGRATIONS, cluster: clusterStack.cluster },
  });
  const stageTpl = Template.fromStack(stageStack);

  it('provisions an APIGW v2 DomainName at <app>-pr-<n>-api.preview.borso.fr', () => {
    stageTpl.hasResourceProperties('AWS::ApiGatewayV2::DomainName', {
      DomainName: 'test-app-pr-12-api.preview.borso.fr',
    });
    stageTpl.resourceCountIs('AWS::ApiGatewayV2::ApiMapping', 1);
  });

  it('provisions A + AAAA Route 53 alias records for the API hostname', () => {
    stageTpl.resourceCountIs('AWS::Route53::RecordSet', 2);
  });

  it('uses specific origin + credentials for CORS (not wildcard)', () => {
    stageTpl.hasResourceProperties('AWS::ApiGatewayV2::Api', {
      CorsConfiguration: {
        AllowCredentials: true,
        AllowOrigins: ['https://test-app-pr-12.preview.borso.fr'],
      },
    });
  });

  it('injects ALLOW_TEST_SEED=1 on the non-prod API Lambda', () => {
    const lambdas = resourcesOfType(stageTpl, 'AWS::Lambda::Function');
    expect(lambdas.some(hasTestSeedFlag)).toBe(true);
  });

  it('creates no origin-verify value, because no CloudFront sits in front of a preview API', () => {
    stageTpl.resourceCountIs('Custom::OriginVerifyValue', 0);
    const lambdas = resourcesOfType(stageTpl, 'AWS::Lambda::Function');
    expect(lambdas.some(hasOriginVerifySecret)).toBe(false);
  });
});

describe('PreviewableApp (preview, no api/db)', () => {
  it('omits the api + db when not requested', () => {
    const app = new App();
    const stack = new Stack(app, 'S', { env: ENV });
    const previewable = new PreviewableApp(stack, 'App', {
      app: 'test-app',
      stage: 'preview',
      prNumber: 5,
      frontend: { distPath: '.' },
    });
    expect(previewable.api).toBeUndefined();
    expect(previewable.database).toBeUndefined();
    expect(previewable.cluster).toBeUndefined();
    const tpl = Template.fromStack(stack);
    expect(resourcesOfType(tpl, 'AWS::ApiGatewayV2::Api').length).toBe(0);
    tpl.resourceCountIs('AWS::DSQL::Cluster', 0);
  });
});

describe('PreviewableApp (prod, account-scoped bucket name)', () => {
  it('forwards frontend.bucketNameSuffix to the site bucket', () => {
    const stack = new Stack(new App(), 'P', { env: ENV });
    new PreviewableApp(stack, 'App', {
      app: 'test-app',
      stage: 'prod',
      domainName: 'test-app.borso.fr',
      frontend: { distPath: '.', bucketNameSuffix: 'account' },
    });
    Template.fromStack(stack).hasResourceProperties('AWS::S3::Bucket', {
      BucketName: 'test-app-prod-123456789012',
    });
  });

  it('keeps the bucket named <app>-prod without the suffix', () => {
    const stack = new Stack(new App(), 'P', { env: ENV });
    new PreviewableApp(stack, 'App', {
      app: 'test-app',
      stage: 'prod',
      domainName: 'test-app.borso.fr',
      frontend: { distPath: '.' },
    });
    Template.fromStack(stack).hasResourceProperties('AWS::S3::Bucket', {
      BucketName: 'test-app-prod',
    });
  });
});

describe('PreviewableApp (prod, own domain)', () => {
  it('forwards customDomain to the site, which serves every redirected domain', () => {
    const stack = new Stack(new App(), 'P', { env: ENV });
    const hostedZone = HostedZone.fromHostedZoneAttributes(stack, 'Zone', {
      hostedZoneId: 'ZOWN',
      zoneName: 'test-app.fr',
    });
    new PreviewableApp(stack, 'App', {
      app: 'test-app',
      stage: 'prod',
      domainName: 'test-app.fr',
      customDomain: {
        certificate: Certificate.fromCertificateArn(
          stack,
          'Cert',
          'arn:aws:acm:us-east-1:123456789012:certificate/own',
        ),
        hostedZone,
        redirectedDomains: [{ domainName: 'test-app.borso.fr' }],
      },
      frontend: { distPath: '.' },
    });
    Template.fromStack(stack).hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({ Aliases: ['test-app.fr', 'test-app.borso.fr'] }),
    });
  });
});
