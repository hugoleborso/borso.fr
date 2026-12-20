#!/usr/bin/env tsx

import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAwsAccount, requireDeployStage, requirePrNumber } from '@borso/infra';
import { App, Stack } from 'aws-cdk-lib';
import { buildArchipelAppStack } from '../lib/stack.js';

const APP_SLUG = 'archipel';
const PROD_DOMAIN = 'archipel.borso.fr';
const REGION = 'eu-west-3';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(HERE, '..', '..');
const ASSETS_PATH = path.join(WORKSPACE_ROOT, 'dist');
const API_ENTRY = path.join(WORKSPACE_ROOT, 'api', 'src', 'main.ts');

// @FollowsBlueprint cdk-app-entrypoint
const account = requireAwsAccount();
const stage = requireDeployStage();
if (stage === 'integ') {
  throw new Error("archipel: stage 'integ' is reserved and not deployable from this app.");
}

const prNumber = stage === 'preview' ? requirePrNumber() : undefined;
const stackSuffix = stage === 'prod' ? 'prod' : `pr-${prNumber}`;
const appStackName = `${APP_SLUG}-${stackSuffix}`;

const app = new App();
const env = { account, region: REGION };

const appStack = new Stack(app, appStackName, { env });

buildArchipelAppStack({
  scope: appStack,
  stage,
  ...(prNumber === undefined ? {} : { prNumber }),
  domainName: stage === 'prod' ? PROD_DOMAIN : undefined,
  assetsPath: ASSETS_PATH,
  apiEntry: API_ENTRY,
});
