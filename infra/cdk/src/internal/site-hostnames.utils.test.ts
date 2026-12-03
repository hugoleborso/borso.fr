import { App, Stack } from 'aws-cdk-lib';
import { Certificate } from 'aws-cdk-lib/aws-certificatemanager';
import { HostedZone } from 'aws-cdk-lib/aws-route53';
import { describe, expect, it } from 'vitest';
import {
  listSiteHostnames,
  readCanonicalHostRedirect,
  type StaticSiteCustomDomain,
  toFullyQualifiedDomainName,
} from './site-hostnames.utils.js';

const stack = new Stack(new App(), 'Hostnames');
const ownZone = HostedZone.fromHostedZoneAttributes(stack, 'Own', {
  hostedZoneId: 'ZOWN',
  zoneName: 'pragma-music.fr',
});
const customDomain: StaticSiteCustomDomain = {
  certificate: Certificate.fromCertificateArn(
    stack,
    'Cert',
    'arn:aws:acm:us-east-1:1:certificate/c',
  ),
  hostedZone: ownZone,
  redirectedDomains: [
    { domainName: 'pragma.borso.fr' },
    { domainName: 'www.pragma-music.fr', hostedZone: ownZone },
  ],
  retiredServiceWorkerPath: '/sw.js',
  webAuthnRelatedOrigins: ['https://pragma-music.fr'],
};

// @FollowsBlueprint test-pure-unit
describe('site hostnames', () => {
  it('serves one hostname in the shared zone when the site has no domain of its own', () => {
    expect(listSiteHostnames('borso.fr', undefined)).toStrictEqual([
      { domainName: 'borso.fr', hostedZone: undefined },
    ]);
  });

  it('lists the canonical domain first, then every redirected one with its zone', () => {
    expect(listSiteHostnames('pragma-music.fr', customDomain)).toStrictEqual([
      { domainName: 'pragma-music.fr', hostedZone: ownZone },
      { domainName: 'pragma.borso.fr', hostedZone: undefined },
      { domainName: 'www.pragma-music.fr', hostedZone: ownZone },
    ]);
  });

  it('refuses two hostnames in the shared zone, whose records would share one logical id', () => {
    expect(() =>
      listSiteHostnames('pragma-music.fr', {
        ...customDomain,
        redirectedDomains: [{ domainName: 'pragma.borso.fr' }, { domainName: 'band.borso.fr' }],
      }),
    ).toThrow('StaticSite: at most one hostname may live in the shared hosted zone.');
  });

  it('redirects to the canonical host, retires the named worker and lists the passkey origins', () => {
    expect(readCanonicalHostRedirect('pragma-music.fr', customDomain)).toStrictEqual({
      canonicalHost: 'pragma-music.fr',
      retiredServiceWorkerPath: '/sw.js',
      webAuthnRelatedOrigins: ['https://pragma-music.fr'],
    });
  });

  it('only redirects when no worker is retired and no passkey origin is listed', () => {
    const {
      retiredServiceWorkerPath: _ignoredWorker,
      webAuthnRelatedOrigins: _ignoredOrigins,
      ...redirectOnly
    } = customDomain;
    expect(readCanonicalHostRedirect('pragma-music.fr', redirectOnly)).toStrictEqual({
      canonicalHost: 'pragma-music.fr',
    });
  });

  it('adds no redirect without a custom domain, or when it redirects nothing', () => {
    expect(readCanonicalHostRedirect('borso.fr', undefined)).toBeUndefined();
    expect(
      readCanonicalHostRedirect('pragma-music.fr', { ...customDomain, redirectedDomains: [] }),
    ).toBeUndefined();
  });

  it('ends a record name with one dot, so a token zone name is never appended twice', () => {
    expect(toFullyQualifiedDomainName('pragma-music.fr')).toBe('pragma-music.fr.');
    expect(toFullyQualifiedDomainName('pragma-music.fr.')).toBe('pragma-music.fr.');
  });
});
