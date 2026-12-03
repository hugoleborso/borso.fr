import { App, Stack } from 'aws-cdk-lib';
import { Capture, Match } from 'aws-cdk-lib/assertions';
import { Certificate } from 'aws-cdk-lib/aws-certificatemanager';
import { HostedZone } from 'aws-cdk-lib/aws-route53';
import { describe, expect, it } from 'vitest';
import { StaticSite } from '../../src/constructs/static-site.js';
import { API_VIEWER_ADDRESS_FUNCTION_CODE } from '../../src/internal/cf-api-viewer-address.js';
import { ORIGIN_VERIFY_HEADER } from '../../src/internal/client-address.js';
import { outputValues, synthTemplate as synth } from './helpers/template.js';

const ORIGIN_VERIFY_VALUE = 'origin-verify-test-value';

// @FollowsBlueprint test-cdk-synth
describe('StaticSite (prod)', () => {
  const tpl = synth((stack) => {
    new StaticSite(stack, 'Site', {
      app: 'borso-fr',
      stage: 'prod',
      domainName: 'borso.fr',
      assetsPath: '.',
    });
  });

  it('creates the alias R53 records with the exact FQDN (no zone double-suffix)', () => {
    tpl.hasResourceProperties('AWS::Route53::RecordSet', {
      Type: 'A',
      Name: 'borso.fr.',
    });
    tpl.hasResourceProperties('AWS::Route53::RecordSet', {
      Type: 'AAAA',
      Name: 'borso.fr.',
    });
    expect(JSON.stringify(tpl.toJSON())).not.toContain('borso.fr.borso.fr');
  });

  it('keeps the bucket named <app>-prod when no suffix is asked for, so no existing bucket is replaced', () => {
    tpl.hasResourceProperties('AWS::S3::Bucket', { BucketName: 'borso-fr-prod' });
  });

  it('creates a private S3 bucket with TLS-only access', () => {
    tpl.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
      },
    });
  });

  it('sets DeletionPolicy=Delete on the bucket so failed first deploys roll back cleanly', () => {
    tpl.hasResource('AWS::S3::Bucket', {
      DeletionPolicy: 'Delete',
      UpdateReplacePolicy: 'Delete',
    });
  });

  it('provisions an autoDeleteObjects custom resource so destroy actually destroys', () => {
    tpl.hasResourceProperties('Custom::S3AutoDeleteObjects', {
      BucketName: Match.anyValue(),
    });
  });

  it('creates a CloudFront distribution bound to the apex domain', () => {
    tpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Aliases: ['borso.fr'],
        DefaultRootObject: 'index.html',
      }),
    });
  });

  it('creates A and AAAA Route 53 alias records', () => {
    tpl.resourceCountIs('AWS::Route53::RecordSet', 2);
  });

  it('returns /404.jpeg directly as the 404 response body when spaFallback is off', () => {
    tpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        CustomErrorResponses: Match.arrayWith([
          Match.objectLike({
            ErrorCode: 404,
            ResponsePagePath: '/404.jpeg',
          }),
        ]),
      }),
    });
    expect(JSON.stringify(tpl.toJSON())).not.toContain('"ResponseCode":"200"');
  });

  it('omits the /api/* cache behavior when no api prop is passed', () => {
    tpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({ CacheBehaviors: Match.absent() }),
    });
  });

  it('grants the CloudFront OAC principal s3:ListBucket so S3 returns 404 (not 403) for missing keys', () => {
    tpl.hasResourceProperties('AWS::S3::BucketPolicy', {
      PolicyDocument: Match.objectLike({
        Statement: Match.arrayWith([
          Match.objectLike({
            Effect: 'Allow',
            Action: 's3:ListBucket',
            Principal: { Service: 'cloudfront.amazonaws.com' },
          }),
        ]),
      }),
    });
  });
});

describe('StaticSite (prod, with same-origin /api/* routing)', () => {
  const CACHING_DISABLED_ID = '4135ea2d-6df8-44a3-9df3-4b5a84be39ad';
  const tpl = synth((stack) => {
    new StaticSite(stack, 'Site', {
      app: 'last-loop-lepin',
      stage: 'prod',
      domainName: 'last-loop-lepin.borso.fr',
      assetsPath: '.',
      api: {
        domainName: 'reocri5iel.execute-api.eu-west-3.amazonaws.com',
        originVerifyValue: ORIGIN_VERIFY_VALUE,
      },
    });
  });

  it('routes /api/* to the API hostname with caching disabled', () => {
    tpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        CacheBehaviors: Match.arrayWith([Match.objectLike({ PathPattern: '/api/*' })]),
        Origins: Match.arrayWith([
          Match.objectLike({
            DomainName: 'reocri5iel.execute-api.eu-west-3.amazonaws.com',
            CustomOriginConfig: Match.anyValue(),
          }),
        ]),
      }),
    });
    expect(JSON.stringify(tpl.toJSON())).toContain(CACHING_DISABLED_ID);
  });

  it('sends the origin-verify header to the API origin', () => {
    tpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Origins: Match.arrayWith([
          Match.objectLike({
            OriginCustomHeaders: [
              { HeaderName: ORIGIN_VERIFY_HEADER, HeaderValue: ORIGIN_VERIFY_VALUE },
            ],
          }),
        ]),
      }),
    });
  });

  it('runs the viewer-address function on every /api/* viewer request', () => {
    tpl.hasResourceProperties('AWS::CloudFront::Function', {
      FunctionCode: API_VIEWER_ADDRESS_FUNCTION_CODE,
    });
    tpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        CacheBehaviors: Match.arrayWith([
          Match.objectLike({
            PathPattern: '/api/*',
            FunctionAssociations: [Match.objectLike({ EventType: 'viewer-request' })],
          }),
        ]),
      }),
    });
  });

  it('routes every listed path pattern to one API origin, each behaviour with caching disabled and the viewer-address function', () => {
    const listedPatterns = ['/api/*', '/mcp', '/.well-known/oauth-*'];
    const customTpl = synth((stack) => {
      new StaticSite(stack, 'Site', {
        app: 'borso-fr',
        stage: 'prod',
        domainName: 'borso.fr',
        assetsPath: '.',
        api: {
          domainName: 'x.execute-api.eu-west-3.amazonaws.com',
          originVerifyValue: ORIGIN_VERIFY_VALUE,
          pathPatterns: listedPatterns,
        },
      });
    });
    const targetOriginId = new Capture();
    customTpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        CacheBehaviors: listedPatterns.map((pathPattern) =>
          Match.objectLike({
            PathPattern: pathPattern,
            TargetOriginId: targetOriginId,
            CachePolicyId: CACHING_DISABLED_ID,
            FunctionAssociations: [Match.objectLike({ EventType: 'viewer-request' })],
          }),
        ),
        Origins: Match.arrayWith([
          Match.objectLike({
            DomainName: 'x.execute-api.eu-west-3.amazonaws.com',
            OriginCustomHeaders: [
              { HeaderName: ORIGIN_VERIFY_HEADER, HeaderValue: ORIGIN_VERIFY_VALUE },
            ],
          }),
        ]),
      }),
    });
    const capturedOriginIds = new Set([targetOriginId.asString()]);
    while (targetOriginId.next()) capturedOriginIds.add(targetOriginId.asString());
    expect(capturedOriginIds.size).toBe(1);
    expect(
      JSON.stringify(customTpl.toJSON()).split('x.execute-api.eu-west-3.amazonaws.com'),
    ).toHaveLength(2);
  });
});

describe('StaticSite (prod, subdomain)', () => {
  const tpl = synth((stack) => {
    new StaticSite(stack, 'Site', {
      app: 'borsouvertures',
      stage: 'prod',
      domainName: 'borsouvertures.borso.fr',
      assetsPath: '.',
    });
  });

  it('creates the alias R53 records with the exact subdomain FQDN', () => {
    tpl.hasResourceProperties('AWS::Route53::RecordSet', {
      Type: 'A',
      Name: 'borsouvertures.borso.fr.',
    });
    tpl.hasResourceProperties('AWS::Route53::RecordSet', {
      Type: 'AAAA',
      Name: 'borsouvertures.borso.fr.',
    });
    expect(JSON.stringify(tpl.toJSON())).not.toContain('borsouvertures.borso.fr.borso.fr');
  });
});

describe('StaticSite (prod, trailing-dot domainName is idempotent)', () => {
  const tpl = synth((stack) => {
    new StaticSite(stack, 'Site', {
      app: 'borso-fr',
      stage: 'prod',
      domainName: 'borso.fr.',
      assetsPath: '.',
    });
  });

  it('keeps the record Name as a single-trailing-dot FQDN', () => {
    tpl.hasResourceProperties('AWS::Route53::RecordSet', {
      Type: 'A',
      Name: 'borso.fr.',
    });
    expect(JSON.stringify(tpl.toJSON())).not.toContain('borso.fr..');
  });
});

describe('StaticSite (preview)', () => {
  const tpl = synth((stack) => {
    new StaticSite(stack, 'Site', {
      app: 'test-app',
      stage: 'preview',
      prNumber: 42,
      assetsPath: '.',
    });
  });

  it('does not create its own bucket or distribution', () => {
    tpl.resourceCountIs('AWS::S3::Bucket', 0);
    tpl.resourceCountIs('AWS::CloudFront::Distribution', 0);
  });

  it('emits a Url output pointing at the preview hostname', () => {
    expect(outputValues(tpl)).toContain('https://test-app-pr-42.preview.borso.fr');
  });

  it('issues a CloudFront invalidation scoped to this PR prefix on every redeploy', () => {
    const json = JSON.stringify(tpl.toJSON());
    expect(json).toContain('"DistributionPaths":["/test-app/pr-42/*"]');
    expect(json).toContain('/borso/shared/previews-distribution-id');
    expect(json).toContain('/borso/shared/previews-distribution-domain');
  });
});

describe('StaticSite (integ stage)', () => {
  const tpl = synth((stack) => {
    new StaticSite(stack, 'Site', {
      app: 'integ-app',
      stage: 'integ',
      prNumber: 7,
      assetsPath: '.',
    });
  });

  it('uploads to the shared previews bucket at the integ-prefixed key', () => {
    expect(outputValues(tpl)).toContain('https://bp-integ-integ-app-pr-7.preview.borso.fr');
  });
});

describe('StaticSite (validation)', () => {
  it('rejects prod without domainName', () => {
    expect(() =>
      synth((stack) => {
        new StaticSite(stack, 'Site', { app: 'test-app', stage: 'prod', assetsPath: '.' });
      }),
    ).toThrow();
  });

  it('rejects bad app slugs', () => {
    expect(() =>
      synth((stack) => {
        new StaticSite(stack, 'Site', {
          app: 'Bad_Slug',
          stage: 'prod',
          domainName: 'borso.fr',
          assetsPath: '.',
        });
      }),
    ).toThrow();
  });
});

// @FollowsBlueprint test-cdk-synth
describe('StaticSite (prod) — the copies a browser holds of a deploy', () => {
  const tpl = synth((stack) => {
    new StaticSite(stack, 'Site', {
      app: 'pragma',
      stage: 'prod',
      domainName: 'pragma.borso.fr',
      assetsPath: '.',
      spaFallback: true,
    });
  });

  it('uploads the entry points and the fingerprinted assets as two deployments, nothing more', () => {
    expect(Object.keys(tpl.findResources('Custom::CDKBucketDeployment'))).toHaveLength(2);
  });

  it('serves a fingerprinted asset as immutable, and keeps it past the deploy that replaced it', () => {
    tpl.hasResourceProperties('Custom::CDKBucketDeployment', {
      Include: ['assets/*'],
      Prune: false,
      SystemMetadata: Match.objectLike({
        'cache-control': 'public, max-age=31536000, immutable',
      }),
    });
  });

  it('makes a browser revalidate index.html, so a deploy is never hidden behind a heuristic cache', () => {
    tpl.hasResourceProperties('Custom::CDKBucketDeployment', {
      Exclude: ['assets/*'],
      Prune: false,
      SystemMetadata: Match.objectLike({
        'cache-control': 'no-cache, must-revalidate',
      }),
    });
  });
});

describe('StaticSite (prod, account-scoped bucket name)', () => {
  it('appends the stack account to the bucket name, because S3 names are global across accounts', () => {
    const tpl = synth((stack) => {
      new StaticSite(stack, 'Site', {
        app: 'talos',
        stage: 'prod',
        domainName: 'talos.borso.fr',
        assetsPath: '.',
        bucketNameSuffix: 'account',
      });
    });
    tpl.hasResourceProperties('AWS::S3::Bucket', { BucketName: 'talos-prod-123456789012' });
  });

  it('refuses a stack with no env.account, whose account is only known at deploy time', () => {
    const stack = new Stack(new App(), 'AgnosticStack');
    expect(
      () =>
        new StaticSite(stack, 'Site', {
          app: 'talos',
          stage: 'prod',
          domainName: 'talos.borso.fr',
          assetsPath: '.',
          bucketNameSuffix: 'account',
        }),
    ).toThrow('StaticSite: bucketNameSuffix "account" needs a stack whose env.account is set.');
  });

  it('ignores the suffix on a preview, which writes to the shared previews bucket', () => {
    const tpl = synth((stack) => {
      new StaticSite(stack, 'Site', {
        app: 'talos',
        stage: 'preview',
        prNumber: 7,
        assetsPath: '.',
        bucketNameSuffix: 'account',
      });
    });
    tpl.resourceCountIs('AWS::S3::Bucket', 0);
  });
});

function buildCustomDomain(stack: Stack, redirectsToSharedZone: readonly string[]) {
  const certificate = Certificate.fromCertificateArn(
    stack,
    'MovedCert',
    'arn:aws:acm:us-east-1:123456789012:certificate/moved',
  );
  const hostedZone = HostedZone.fromHostedZoneAttributes(stack, 'MovedZone', {
    hostedZoneId: 'ZMOVED',
    zoneName: 'pragma-music.fr',
  });
  return {
    certificate,
    hostedZone,
    redirectedDomains: [
      ...redirectsToSharedZone.map((domainName) => ({ domainName })),
      { domainName: 'www.pragma-music.fr', hostedZone },
    ],
    retiredServiceWorkerPath: '/sw.js',
  };
}

// @FollowsBlueprint test-cdk-synth
describe('StaticSite (prod) — a site moved to its own domain', () => {
  const tpl = synth((stack) => {
    new StaticSite(stack, 'Site', {
      app: 'pragma',
      stage: 'prod',
      domainName: 'pragma-music.fr',
      customDomain: buildCustomDomain(stack, ['pragma.borso.fr']),
      assetsPath: '.',
      spaFallback: true,
      api: {
        domainName: 'x.execute-api.eu-west-3.amazonaws.com',
        originVerifyValue: ORIGIN_VERIFY_VALUE,
      },
    });
  });

  it('serves the new domain and every redirected one from the same distribution, so no alias moves', () => {
    tpl.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Aliases: ['pragma-music.fr', 'pragma.borso.fr', 'www.pragma-music.fr'],
        ViewerCertificate: Match.objectLike({
          AcmCertificateArn: 'arn:aws:acm:us-east-1:123456789012:certificate/moved',
        }),
      }),
    });
  });

  it('keeps the logical id of the record in the shared zone, so the old record is never replaced', () => {
    const records = tpl.findResources('AWS::Route53::RecordSet');
    const sharedZoneRecords = Object.entries(records).filter(([, record]) =>
      JSON.stringify(record).includes('pragma.borso.fr.'),
    );
    expect(
      sharedZoneRecords.map(([logicalId]) => logicalId.replace(/[0-9A-F]{8}$/, '')),
    ).toStrictEqual(['SiteAliasA', 'SiteAliasAAAA']);
  });

  it('points the new domain and its www at the distribution from their own zone', () => {
    for (const name of ['pragma-music.fr.', 'www.pragma-music.fr.']) {
      for (const type of ['A', 'AAAA']) {
        tpl.hasResourceProperties('AWS::Route53::RecordSet', {
          Name: name,
          Type: type,
          HostedZoneId: 'ZMOVED',
        });
      }
    }
  });

  it('puts the redirect in front of the page rewrite and the API viewer address alike', () => {
    const functionCodes = Object.values(tpl.findResources('AWS::CloudFront::Function')).map(
      (resource) => JSON.stringify(resource),
    );
    expect(functionCodes).toHaveLength(2);
    for (const code of functionCodes) {
      expect(code).toContain('canonicalHostResponse');
      expect(code).toContain('pragma-music.fr');
    }
  });
});

describe('StaticSite (prod) — hostnames in the shared zone', () => {
  it('refuses two hostnames in the shared zone, whose records would share one logical id', () => {
    expect(() =>
      synth((stack) => {
        new StaticSite(stack, 'Site', {
          app: 'pragma',
          stage: 'prod',
          domainName: 'pragma-music.fr',
          customDomain: {
            ...buildCustomDomain(stack, ['pragma.borso.fr', 'band.borso.fr']),
          },
          assetsPath: '.',
        });
      }),
    ).toThrow('StaticSite: at most one hostname may live in the shared hosted zone.');
  });

  it('adds no redirect when a custom domain redirects nothing', () => {
    const tpl = synth((stack) => {
      new StaticSite(stack, 'Site', {
        app: 'pragma',
        stage: 'prod',
        domainName: 'pragma-music.fr',
        customDomain: { ...buildCustomDomain(stack, []), redirectedDomains: [] },
        assetsPath: '.',
      });
    });
    expect(JSON.stringify(tpl.toJSON())).not.toContain('canonicalHostResponse');
  });
});
