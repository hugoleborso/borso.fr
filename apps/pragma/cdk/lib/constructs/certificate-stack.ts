import { Stack, type StackProps } from 'aws-cdk-lib';
import {
  Certificate,
  CertificateValidation,
  type ICertificate,
} from 'aws-cdk-lib/aws-certificatemanager';
import { HostedZone } from 'aws-cdk-lib/aws-route53';
import type { Construct } from 'constructs';

export interface PragmaDomains {
  readonly canonical: string;
  readonly www: string;
  readonly legacy: string;
}

export interface HostedZoneReference {
  readonly hostedZoneId: string;
  readonly zoneName: string;
}

export interface PragmaHostedZones {
  readonly canonical: HostedZoneReference;
  readonly legacy: HostedZoneReference;
}

export const PRAGMA_DOMAINS: PragmaDomains = {
  canonical: 'pragma-music.fr',
  www: 'www.pragma-music.fr',
  legacy: 'pragma.borso.fr',
};

export const PRAGMA_HOSTED_ZONES: PragmaHostedZones = {
  canonical: { hostedZoneId: 'Z083655530XO6MOOVOS1Q', zoneName: 'pragma-music.fr' },
  legacy: { hostedZoneId: 'Z01522742V0MX7BURAOTW', zoneName: 'borso.fr' },
};

export interface PragmaCertificateStackProps extends StackProps {
  readonly domains: PragmaDomains;
  readonly hostedZones: PragmaHostedZones;
}

// @FollowsBlueprint shared-account-stack
export class PragmaCertificateStack extends Stack {
  public readonly certificate: ICertificate;

  constructor(scope: Construct, id: string, props: PragmaCertificateStackProps) {
    super(scope, id, props);
    const canonicalZone = HostedZone.fromHostedZoneAttributes(
      this,
      'CanonicalZone',
      props.hostedZones.canonical,
    );
    const legacyZone = HostedZone.fromHostedZoneAttributes(
      this,
      'LegacyZone',
      props.hostedZones.legacy,
    );
    this.certificate = new Certificate(this, 'Certificate', {
      domainName: props.domains.canonical,
      subjectAlternativeNames: [props.domains.www, props.domains.legacy],
      validation: CertificateValidation.fromDnsMultiZone({
        [props.domains.canonical]: canonicalZone,
        [props.domains.www]: canonicalZone,
        [props.domains.legacy]: legacyZone,
      }),
    });
  }
}
