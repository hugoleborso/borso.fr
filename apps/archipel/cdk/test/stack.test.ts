/**
 * @vitest-environment node
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildArchipelAppStack } from '../lib/stack.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(HERE, '..', '..');
const FAKE_ASSETS_DIR = path.join(WORKSPACE_ROOT, 'site');
const API_ENTRY = path.join(WORKSPACE_ROOT, 'api', 'src', 'main.ts');
const PREVIEW_PR_NUMBER = 1;
const PROD_DOMAIN = 'archipel.borso.fr';
const ACCOUNT = '123456789012';

const SYNTH_WARMUP_TIMEOUT_MILLISECONDS = 300_000;

const API_FUNCTION_LOGICAL_ID_FRAGMENT = 'AppApiFn';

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
  const stack = new Stack(app, stage === 'prod' ? 'archipel-prod' : 'archipel-pr-1', { env });
  buildArchipelAppStack({
    scope: stack,
    stage,
    ...(stage === 'preview' ? { prNumber: PREVIEW_PR_NUMBER } : {}),
    domainName: stage === 'prod' ? PROD_DOMAIN : undefined,
    assetsPath: FAKE_ASSETS_DIR,
    apiEntry: API_ENTRY,
  });
  return Template.fromStack(stack);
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

  it('declares no Secrets Manager resources', () => {
    for (const stage of ['prod', 'preview'] as const) {
      expect(synthAppStack(stage).findResources('AWS::SecretsManager::Secret')).toEqual({});
    }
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
