/**
 * @vitest-environment node
 */

import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { describe, it } from 'vitest';
import {
  PRAGMA_DOMAINS,
  PRAGMA_HOSTED_ZONES,
  PragmaCertificateStack,
} from '../lib/constructs/certificate-stack.js';

// @FollowsBlueprint test-cdk-synth
describe('PragmaCertificateStack', () => {
  const template = Template.fromStack(
    new PragmaCertificateStack(new App(), 'pragma-prod-certificate', {
      env: { account: '123456789012', region: 'us-east-1' },
      domains: PRAGMA_DOMAINS,
      hostedZones: PRAGMA_HOSTED_ZONES,
    }),
  );

  it('covers the new domain, its www and the old host, so one distribution can answer all three', () => {
    template.hasResourceProperties('AWS::CertificateManager::Certificate', {
      DomainName: 'pragma-music.fr',
      SubjectAlternativeNames: ['www.pragma-music.fr', 'pragma.borso.fr'],
      ValidationMethod: 'DNS',
    });
  });

  it('validates each name in the zone that holds it', () => {
    template.hasResourceProperties('AWS::CertificateManager::Certificate', {
      DomainValidationOptions: [
        { DomainName: 'pragma-music.fr', HostedZoneId: 'Z083655530XO6MOOVOS1Q' },
        { DomainName: 'www.pragma-music.fr', HostedZoneId: 'Z083655530XO6MOOVOS1Q' },
        { DomainName: 'pragma.borso.fr', HostedZoneId: 'Z01522742V0MX7BURAOTW' },
      ],
    });
  });
});
