import type { ICertificate } from 'aws-cdk-lib/aws-certificatemanager';
import type { IHostedZone } from 'aws-cdk-lib/aws-route53';
import type { CanonicalHostRedirect } from './cf-canonical-host-redirect.js';

const FULLY_QUALIFIED_DOMAIN_SUFFIX = '.';

export interface RedirectedDomain {
  readonly domainName: string;
  readonly hostedZone?: IHostedZone;
}

export interface StaticSiteCustomDomain {
  readonly certificate: ICertificate;
  readonly hostedZone: IHostedZone;
  readonly redirectedDomains: readonly RedirectedDomain[];
  readonly retiredServiceWorkerPath?: string;
  readonly webAuthnRelatedOrigins?: readonly string[];
}

export interface SiteHostname {
  readonly domainName: string;
  readonly hostedZone: IHostedZone | undefined;
}

export function readCanonicalHostRedirect(
  domainName: string,
  customDomain: StaticSiteCustomDomain | undefined,
): CanonicalHostRedirect | undefined {
  if (customDomain === undefined || customDomain.redirectedDomains.length === 0) return undefined;
  return {
    canonicalHost: domainName,
    ...(customDomain.retiredServiceWorkerPath === undefined
      ? {}
      : { retiredServiceWorkerPath: customDomain.retiredServiceWorkerPath }),
    ...(customDomain.webAuthnRelatedOrigins === undefined
      ? {}
      : { webAuthnRelatedOrigins: customDomain.webAuthnRelatedOrigins }),
  };
}

export function listSiteHostnames(
  domainName: string,
  customDomain: StaticSiteCustomDomain | undefined,
): readonly SiteHostname[] {
  if (customDomain === undefined) return [{ domainName, hostedZone: undefined }];
  const hostnames = [
    { domainName, hostedZone: customDomain.hostedZone },
    ...customDomain.redirectedDomains.map((redirected) => ({
      domainName: redirected.domainName,
      hostedZone: redirected.hostedZone,
    })),
  ];
  if (hostnames.filter((hostname) => hostname.hostedZone === undefined).length > 1) {
    throw new Error('StaticSite: at most one hostname may live in the shared hosted zone.');
  }
  return hostnames;
}

export function toFullyQualifiedDomainName(domainName: string): string {
  return domainName.endsWith(FULLY_QUALIFIED_DOMAIN_SUFFIX)
    ? domainName
    : `${domainName}${FULLY_QUALIFIED_DOMAIN_SUFFIX}`;
}
