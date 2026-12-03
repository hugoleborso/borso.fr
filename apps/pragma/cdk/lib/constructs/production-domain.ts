import type { StaticSiteCustomDomain } from '@borso/infra';
import { type App, Stack } from 'aws-cdk-lib';
import { Certificate, CertificateValidation } from 'aws-cdk-lib/aws-certificatemanager';
import { HostedZone } from 'aws-cdk-lib/aws-route53';

const CERTIFICATE_REGION = 'us-east-1';
const CERTIFICATE_STACK_NAME = 'pragma-prod-certificate';
const RETIRED_SERVICE_WORKER_PATH = '/sw.js';

export const PRAGMA_DOMAINS = {
  canonical: 'pragma-music.fr',
  www: 'www.pragma-music.fr',
  legacy: 'pragma.borso.fr',
} as const;

const PRAGMA_HOSTED_ZONES = {
  canonical: { hostedZoneId: 'Z083655530XO6MOOVOS1Q', zoneName: 'pragma-music.fr' },
  legacy: { hostedZoneId: 'Z01522742V0MX7BURAOTW', zoneName: 'borso.fr' },
} as const;

export interface PragmaProductionDomain {
  readonly customDomain: StaticSiteCustomDomain;
  readonly passkeyRelyingPartyId: string;
}

export interface BuildPragmaProductionDomainProps {
  readonly app: App;
  readonly appStack: Stack;
  readonly account: string;
}

// @FollowsBlueprint app-cdk-stack
export function buildPragmaProductionDomain(
  props: BuildPragmaProductionDomainProps,
): PragmaProductionDomain {
  const certificateStack = new Stack(props.app, CERTIFICATE_STACK_NAME, {
    env: { account: props.account, region: CERTIFICATE_REGION },
    crossRegionReferences: true,
  });
  const certificateZone = HostedZone.fromHostedZoneAttributes(
    certificateStack,
    'CanonicalZone',
    PRAGMA_HOSTED_ZONES.canonical,
  );
  const legacyZone = HostedZone.fromHostedZoneAttributes(
    certificateStack,
    'LegacyZone',
    PRAGMA_HOSTED_ZONES.legacy,
  );
  const certificate = new Certificate(certificateStack, 'Certificate', {
    domainName: PRAGMA_DOMAINS.canonical,
    subjectAlternativeNames: [PRAGMA_DOMAINS.www, PRAGMA_DOMAINS.legacy],
    validation: CertificateValidation.fromDnsMultiZone({
      [PRAGMA_DOMAINS.canonical]: certificateZone,
      [PRAGMA_DOMAINS.www]: certificateZone,
      [PRAGMA_DOMAINS.legacy]: legacyZone,
    }),
  });
  const canonicalZone = HostedZone.fromHostedZoneAttributes(
    props.appStack,
    'CanonicalZone',
    PRAGMA_HOSTED_ZONES.canonical,
  );
  return {
    customDomain: {
      certificate,
      hostedZone: canonicalZone,
      redirectedDomains: [
        { domainName: PRAGMA_DOMAINS.legacy },
        { domainName: PRAGMA_DOMAINS.www, hostedZone: canonicalZone },
      ],
      retiredServiceWorkerPath: RETIRED_SERVICE_WORKER_PATH,
      webAuthnRelatedOrigins: [`https://${PRAGMA_DOMAINS.canonical}`],
    },
    passkeyRelyingPartyId: PRAGMA_DOMAINS.legacy,
  };
}
