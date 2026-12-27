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
import {
  buildPragmaProductionDomain,
  CERTIFICATE_STACK,
  PRAGMA_DOMAINS,
} from '../lib/constructs/production-domain.js';
import { buildPragmaAppStack } from '../lib/stack.js';

const NO_STACK: readonly string[] = [];
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(HERE, '..', '..');
const ACCOUNT = '123456789012';
const SYNTH_TIMEOUT_MILLISECONDS = 300_000;
const LIVE_LEGACY_RECORD_IDS = ['AppSiteAliasA846B9576', 'AppSiteAliasAAAA8DAC7399'];

interface ProductionTemplates {
  readonly appTemplate: Template;
  readonly certificateTemplate: Template;
}

const synthesized = new Map<'prod', ProductionTemplates>();

function synthProduction(): ProductionTemplates {
  const app = new App({ context: { [BUNDLING_STACKS]: NO_STACK } });
  const env = { account: ACCOUNT, region: 'eu-west-3' };
  const clusterStack = new DsqlClusterStack(app, 'pragma-cluster', { app: 'pragma', env });
  const appStack = new Stack(app, 'pragma-prod', { env, crossRegionReferences: true });
  const certificateStack = new Stack(app, CERTIFICATE_STACK.name, {
    env: { account: ACCOUNT, region: CERTIFICATE_STACK.region },
    crossRegionReferences: true,
  });
  buildPragmaAppStack({
    scope: appStack,
    stage: 'prod',
    domainName: PRAGMA_DOMAINS.canonical,
    ...buildPragmaProductionDomain({ appStack, certificateStack }),
    assetsPath: path.join(WORKSPACE_ROOT, 'site'),
    apiEntry: path.join(WORKSPACE_ROOT, 'api', 'src', 'main.ts'),
    websocketEntry: path.join(WORKSPACE_ROOT, 'api', 'src', 'main.websocket.ts'),
    migrationsPath: path.join(WORKSPACE_ROOT, 'api', 'src', 'database', 'migrations'),
    cluster: clusterStack.cluster,
  });
  return {
    appTemplate: Template.fromStack(appStack),
    certificateTemplate: Template.fromStack(certificateStack),
  };
}

function readTemplates(): ProductionTemplates {
  const cached = synthesized.get('prod');
  if (cached !== undefined) return cached;
  const built = synthProduction();
  synthesized.set('prod', built);
  return built;
}

function recordIdsNamed(template: Template, recordName: string): string[] {
  return Object.entries(template.findResources('AWS::Route53::RecordSet'))
    .filter(([, record]) => JSON.stringify(record).includes(`"Name":"${recordName}"`))
    .map(([logicalId]) => logicalId)
    .toSorted();
}

// @FollowsBlueprint test-cdk-synth
describe('pragma in production, on pragma-music.fr', () => {
  beforeAll(() => {
    readTemplates();
  }, SYNTH_TIMEOUT_MILLISECONDS);

  it('answers the new domain, the old host and www from one distribution', () => {
    readTemplates().appTemplate.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Aliases: ['pragma-music.fr', 'pragma.borso.fr', 'www.pragma-music.fr'],
      }),
    });
  });

  it('keeps the live pragma.borso.fr records under their logical ids, so the deploy never recreates them', () => {
    expect(recordIdsNamed(readTemplates().appTemplate, 'pragma.borso.fr.')).toStrictEqual(
      LIVE_LEGACY_RECORD_IDS,
    );
  });

  it('points the new domain and its www at the distribution from their own zone', () => {
    for (const name of ['pragma-music.fr.', 'www.pragma-music.fr.']) {
      for (const type of ['A', 'AAAA']) {
        readTemplates().appTemplate.hasResourceProperties('AWS::Route53::RecordSet', {
          Name: name,
          Type: type,
          HostedZoneId: 'Z083655530XO6MOOVOS1Q',
        });
      }
    }
  });

  it('retires the old worker at /sw.js on the old host', () => {
    expect(JSON.stringify(readTemplates().appTemplate.toJSON())).toContain(
      'var RETIRED_SERVICE_WORKER_PATH = \\"/sw.js\\"',
    );
  });

  it('keeps passkeys on pragma.borso.fr and lists pragma-music.fr as their related origin', () => {
    const { appTemplate } = readTemplates();
    appTemplate.hasResourceProperties('AWS::Lambda::Function', {
      Environment: {
        Variables: Match.objectLike({
          WEBAUTHN_RELYING_PARTY_ID: 'pragma.borso.fr',
          WEBAUTHN_ORIGIN: 'https://pragma-music.fr',
        }),
      },
    });
    const relatedOriginsDocument = JSON.stringify({ origins: ['https://pragma-music.fr'] });
    const asFunctionSource = JSON.stringify(relatedOriginsDocument);
    expect(JSON.stringify(appTemplate.toJSON())).toContain(
      JSON.stringify(asFunctionSource).slice(1, -1),
    );
  });

  it('certifies all three names, each validated in the zone that holds it', () => {
    readTemplates().certificateTemplate.hasResourceProperties(
      'AWS::CertificateManager::Certificate',
      {
        DomainName: 'pragma-music.fr',
        SubjectAlternativeNames: ['www.pragma-music.fr', 'pragma.borso.fr'],
        DomainValidationOptions: [
          { DomainName: 'pragma-music.fr', HostedZoneId: 'Z083655530XO6MOOVOS1Q' },
          { DomainName: 'www.pragma-music.fr', HostedZoneId: 'Z083655530XO6MOOVOS1Q' },
          { DomainName: 'pragma.borso.fr', HostedZoneId: 'Z01522742V0MX7BURAOTW' },
        ],
      },
    );
  });
});
