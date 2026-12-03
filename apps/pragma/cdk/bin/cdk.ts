#!/usr/bin/env tsx

import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DsqlClusterStack,
  requireAwsAccount,
  requireDeployStage,
  requirePrNumber,
  type SourceMapUpload,
  type StaticSiteCustomDomain,
} from '@borso/infra';
import { App, Stack } from 'aws-cdk-lib';
import { HostedZone } from 'aws-cdk-lib/aws-route53';
import {
  PRAGMA_DOMAINS,
  PRAGMA_HOSTED_ZONES,
  PragmaCertificateStack,
} from '../lib/constructs/certificate-stack.js';
import { buildPragmaAppStack } from '../lib/stack.js';

const APP_SLUG = 'pragma';
const REGION = 'eu-west-3';
const CERTIFICATE_REGION = 'us-east-1';
const RETIRED_SERVICE_WORKER_PATH = '/sw.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT_RELATIVE = path.resolve(HERE, '..', '..');
const ASSETS_PATH = path.join(REPO_ROOT_RELATIVE, 'dist');
const API_ENTRY = path.join(REPO_ROOT_RELATIVE, 'api', 'src', 'main.ts');
const WEBSOCKET_ENTRY = path.join(REPO_ROOT_RELATIVE, 'api', 'src', 'main.websocket.ts');
const MIGRATIONS_PATH = path.join(REPO_ROOT_RELATIVE, 'api', 'src', 'database', 'migrations');

/**
 * @Blueprint cdk-app-entrypoint
 * @BlueprintName CDK Application Entry Point
 * @BlueprintUsage Use for the executable that turns the deploy environment into one CDK application tree.
 * @BlueprintDescription Reads every required environment variable through the `require…` helpers before a single construct exists, so a missing account or PR number fails before synth rather than producing a stack named after `undefined`, then routes the stage to a stack name and builds the cluster stack and the application stack in that order; the two front end only applications use the same shape in `apps/<slug>/bin/app.ts` without the cluster and database arm, which is why they are followers of this one rather than a pattern of their own.
 */
const account = requireAwsAccount();
const stage = requireDeployStage();
if (stage === 'integ') {
  throw new Error("pragma: stage 'integ' is reserved and not deployable from this app.");
}

function readOptionalSetting(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value === '' ? undefined : value;
}

const errorReportingDsn = readOptionalSetting('PRAGMA_SENTRY_DSN');
const release = readOptionalSetting('GITHUB_SHA');

function readSourceMapUpload(): SourceMapUpload | undefined {
  const organization = readOptionalSetting('SENTRY_ORG');
  const project = readOptionalSetting('SENTRY_PROJECT');
  const token = readOptionalSetting('SENTRY_AUTH_TOKEN');
  if (organization === undefined || project === undefined) return undefined;
  if (token === undefined || release === undefined) return undefined;
  return { organization, project, release };
}

const sourceMapUpload = readSourceMapUpload();

const prNumber = stage === 'preview' ? requirePrNumber() : undefined;
const stackSuffix = stage === 'prod' ? 'prod' : `pr-${prNumber}`;
const appStackName = `${APP_SLUG}-${stackSuffix}`;
const clusterStackName = `${APP_SLUG}-cluster`;

const app = new App();
const env = { account, region: REGION };

const clusterStack = new DsqlClusterStack(app, clusterStackName, { app: APP_SLUG, env });

const appStack = new Stack(app, appStackName, { env, crossRegionReferences: true });

function buildProductionCustomDomain(): StaticSiteCustomDomain {
  const certificateStack = new PragmaCertificateStack(app, `${APP_SLUG}-prod-certificate`, {
    env: { account, region: CERTIFICATE_REGION },
    crossRegionReferences: true,
    domains: PRAGMA_DOMAINS,
    hostedZones: PRAGMA_HOSTED_ZONES,
  });
  const canonicalZone = HostedZone.fromHostedZoneAttributes(
    appStack,
    'CanonicalZone',
    PRAGMA_HOSTED_ZONES.canonical,
  );
  return {
    certificate: certificateStack.certificate,
    hostedZone: canonicalZone,
    redirectedDomains: [
      { domainName: PRAGMA_DOMAINS.legacy },
      { domainName: PRAGMA_DOMAINS.www, hostedZone: canonicalZone },
    ],
    retiredServiceWorkerPath: RETIRED_SERVICE_WORKER_PATH,
  };
}

buildPragmaAppStack({
  scope: appStack,
  stage,
  ...(prNumber === undefined ? {} : { prNumber }),
  domainName: stage === 'prod' ? PRAGMA_DOMAINS.canonical : undefined,
  ...(stage === 'prod' ? { customDomain: buildProductionCustomDomain() } : {}),
  assetsPath: ASSETS_PATH,
  apiEntry: API_ENTRY,
  websocketEntry: WEBSOCKET_ENTRY,
  migrationsPath: MIGRATIONS_PATH,
  cluster: clusterStack.cluster,
  ...(errorReportingDsn === undefined
    ? {}
    : {
        errorReporting: {
          dsn: errorReportingDsn,
          ...(release === undefined ? {} : { release }),
        },
      }),
  ...(sourceMapUpload === undefined ? {} : { sourceMapUpload }),
});
