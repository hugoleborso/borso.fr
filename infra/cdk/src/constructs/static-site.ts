import * as path from 'node:path';
import { CfnOutput, Duration, RemovalPolicy, Stack, Token } from 'aws-cdk-lib';
import { Certificate } from 'aws-cdk-lib/aws-certificatemanager';
import {
  AllowedMethods,
  CachePolicy,
  Function as CloudFrontFunction,
  Distribution,
  FunctionCode,
  FunctionEventType,
  FunctionRuntime,
  HttpVersion,
  OriginRequestPolicy,
  PriceClass,
  ResponseHeadersPolicy,
  ViewerProtocolPolicy,
} from 'aws-cdk-lib/aws-cloudfront';
import { HttpOrigin, S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { PolicyStatement, ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import {
  AaaaRecord,
  ARecord,
  HostedZone,
  type IHostedZone,
  RecordTarget,
} from 'aws-cdk-lib/aws-route53';
import { CloudFrontTarget } from 'aws-cdk-lib/aws-route53-targets';
import { BlockPublicAccess, Bucket, BucketEncryption } from 'aws-cdk-lib/aws-s3';
import { BucketDeployment, CacheControl, Source } from 'aws-cdk-lib/aws-s3-deployment';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';
import { API_VIEWER_ADDRESS_FUNCTION_CODE } from '../internal/cf-api-viewer-address.js';
import {
  type CanonicalHostRedirect,
  withCanonicalHostRedirect,
} from '../internal/cf-canonical-host-redirect.js';
import {
  listSiteHostnames,
  readCanonicalHostRedirect,
  type StaticSiteCustomDomain,
  toFullyQualifiedDomainName,
} from '../internal/site-hostnames.utils.js';
import { STATIC_SITE_INDEX_REWRITE_FUNCTION_CODE } from '../internal/cf-static-site-index-rewrite.js';
import { ORIGIN_VERIFY_HEADER } from '../internal/client-address.js';
import {
  accountScopedBucketName,
  assertDeployStage,
  type BucketNameSuffix,
  bucketName,
  isProductionStage,
  previewHostname,
  previewS3Prefix,
  type Stage,
  validateAppSlug,
} from '../internal/naming.utils.js';
import { SHARED_SSM_PARAMETERS } from '../internal/shared-ssm.js';
import { applyStandardTags } from '../internal/tags.js';

const ERROR_RESPONSE_TTL_MINUTES = 5;
const BUCKET_DEPLOYMENT_MEMORY_MIB = 512;
const FINGERPRINTED_ASSET_GLOB = 'assets/*';
const FINGERPRINTED_ASSET_MAX_AGE_DAYS = 365;
export type { RedirectedDomain, StaticSiteCustomDomain } from '../internal/site-hostnames.utils.js';
export const DEFAULT_API_PATH_PATTERNS: readonly string[] = ['/api/*'];

export interface StaticSiteProps {
  readonly app: string;
  readonly stage: Stage;
  readonly domainName?: string;
  readonly prNumber?: number;
  readonly assetsPath: string;
  readonly api?: {
    readonly domainName: string;
    readonly originVerifyValue: string;
    readonly pathPatterns?: readonly string[];
  };
  readonly spaFallback?: boolean;
  readonly bucketNameSuffix?: BucketNameSuffix;
  readonly customDomain?: StaticSiteCustomDomain;
}

function withRedirect(code: string, redirect: CanonicalHostRedirect | undefined): string {
  return redirect === undefined ? code : withCanonicalHostRedirect(code, redirect);
}

// @FollowsBlueprint reusable-cdk-construct
export class StaticSite extends Construct {
  public readonly url: string;

  constructor(scope: Construct, id: string, props: StaticSiteProps) {
    super(scope, id);
    validateAppSlug(props.app);
    assertDeployStage(props.stage);
    applyStandardTags(this, props);

    const isProduction = isProductionStage(props.stage);
    this.url = isProduction ? this.buildProd(props) : this.buildPreview(props);

    new CfnOutput(this, 'Url', { value: this.url });
  }

  private buildProd(props: StaticSiteProps): string {
    if (!props.domainName) {
      throw new Error('StaticSite: domainName is required for stage="prod".');
    }
    const bucket = new Bucket(this, 'Bucket', {
      bucketName: this.prodBucketName(props),
      encryption: BucketEncryption.S3_MANAGED,
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      versioned: false,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const cert =
      props.customDomain?.certificate ??
      Certificate.fromCertificateArn(
        this,
        'Cert',
        StringParameter.valueForStringParameter(this, SHARED_SSM_PARAMETERS.certBorsoFrArn),
      );
    const canonicalHostRedirect = readCanonicalHostRedirect(props.domainName, props.customDomain);
    const hostnames = listSiteHostnames(props.domainName, props.customDomain);

    const indexRewriteFunction = new CloudFrontFunction(this, 'IndexRewriteFunction', {
      runtime: FunctionRuntime.JS_2_0,
      code: FunctionCode.fromInline(
        withRedirect(STATIC_SITE_INDEX_REWRITE_FUNCTION_CODE, canonicalHostRedirect),
      ),
      comment: 'Rewrite directory-style URIs to /<dir>/index.html',
    });

    const distribution = new Distribution(this, 'Distribution', {
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: ResponseHeadersPolicy.SECURITY_HEADERS,
        compress: true,
        functionAssociations: [
          {
            function: indexRewriteFunction,
            eventType: FunctionEventType.VIEWER_REQUEST,
          },
        ],
      },
      defaultRootObject: 'index.html',
      domainNames: hostnames.map((hostname) => hostname.domainName),
      certificate: cert,
      httpVersion: HttpVersion.HTTP2_AND_3,
      priceClass: PriceClass.PRICE_CLASS_100,
      errorResponses: props.spaFallback
        ? [
            {
              httpStatus: 404,
              responsePagePath: '/index.html',
              responseHttpStatus: 200,
              ttl: Duration.minutes(ERROR_RESPONSE_TTL_MINUTES),
            },
          ]
        : [
            {
              httpStatus: 404,
              responsePagePath: '/404.jpeg',
              ttl: Duration.minutes(ERROR_RESPONSE_TTL_MINUTES),
            },
          ],
    });

    if (props.api) {
      const viewerAddressFunction = new CloudFrontFunction(this, 'ApiViewerAddressFunction', {
        runtime: FunctionRuntime.JS_2_0,
        code: FunctionCode.fromInline(
          withRedirect(API_VIEWER_ADDRESS_FUNCTION_CODE, canonicalHostRedirect),
        ),
        comment: 'Overwrite the viewer address header the API keys its rate limits on',
      });
      const apiOrigin = new HttpOrigin(props.api.domainName, {
        customHeaders: { [ORIGIN_VERIFY_HEADER]: props.api.originVerifyValue },
      });
      for (const pathPattern of props.api.pathPatterns ?? DEFAULT_API_PATH_PATTERNS) {
        distribution.addBehavior(pathPattern, apiOrigin, {
          allowedMethods: AllowedMethods.ALLOW_ALL,
          viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: CachePolicy.CACHING_DISABLED,
          originRequestPolicy: OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
          functionAssociations: [
            { function: viewerAddressFunction, eventType: FunctionEventType.VIEWER_REQUEST },
          ],
        });
      }
    }

    bucket.addToResourcePolicy(
      new PolicyStatement({
        actions: ['s3:ListBucket'],
        principals: [new ServicePrincipal('cloudfront.amazonaws.com')],
        resources: [bucket.bucketArn],
        conditions: {
          StringEquals: { 'aws:SourceArn': distribution.distributionArn },
        },
      }),
    );

    const fingerprintedAssets = new BucketDeployment(this, 'DeployFingerprintedAssets', {
      sources: [Source.asset(path.resolve(props.assetsPath))],
      destinationBucket: bucket,
      exclude: ['*'],
      include: [FINGERPRINTED_ASSET_GLOB],
      prune: false,
      cacheControl: [
        CacheControl.setPublic(),
        CacheControl.maxAge(Duration.days(FINGERPRINTED_ASSET_MAX_AGE_DAYS)),
        CacheControl.immutable(),
      ],
      memoryLimit: BUCKET_DEPLOYMENT_MEMORY_MIB,
    });

    const entryPoints = new BucketDeployment(this, 'Deploy', {
      sources: [Source.asset(path.resolve(props.assetsPath))],
      destinationBucket: bucket,
      exclude: [FINGERPRINTED_ASSET_GLOB],
      prune: false,
      cacheControl: [CacheControl.noCache(), CacheControl.mustRevalidate()],
      distribution,
      distributionPaths: ['/*'],
      memoryLimit: BUCKET_DEPLOYMENT_MEMORY_MIB,
    });
    entryPoints.node.addDependency(fingerprintedAssets);

    const aliasTarget = RecordTarget.fromAlias(new CloudFrontTarget(distribution));
    for (const hostname of hostnames) {
      const isInSharedZone = hostname.hostedZone === undefined;
      const zone = hostname.hostedZone ?? this.importSharedZone();
      const idSuffix = isInSharedZone ? '' : `-${hostname.domainName}`;
      const recordName = toFullyQualifiedDomainName(hostname.domainName);
      new ARecord(this, `AliasA${idSuffix}`, { zone, recordName, target: aliasTarget });
      new AaaaRecord(this, `AliasAAAA${idSuffix}`, { zone, recordName, target: aliasTarget });
    }

    return `https://${props.domainName}`;
  }

  private importSharedZone(): IHostedZone {
    return HostedZone.fromHostedZoneAttributes(this, 'Zone', {
      hostedZoneId: StringParameter.valueForStringParameter(
        this,
        SHARED_SSM_PARAMETERS.hostedZoneId,
      ),
      zoneName: StringParameter.valueForStringParameter(this, SHARED_SSM_PARAMETERS.hostedZoneName),
    });
  }

  private prodBucketName(props: StaticSiteProps): string {
    if (props.bucketNameSuffix === undefined) {
      return bucketName(props);
    }
    const account = Stack.of(this).account;
    if (Token.isUnresolved(account)) {
      throw new Error(
        'StaticSite: bucketNameSuffix "account" needs a stack whose env.account is set.',
      );
    }
    return accountScopedBucketName(props, account);
  }

  private buildPreview(props: StaticSiteProps): string {
    const sharedBucketName = StringParameter.valueForStringParameter(
      this,
      SHARED_SSM_PARAMETERS.previewsBucketName,
    );
    const sharedBucket = Bucket.fromBucketName(this, 'SharedPreviewsBucket', sharedBucketName);
    const previewsDistribution = Distribution.fromDistributionAttributes(
      this,
      'SharedPreviewsDistribution',
      {
        distributionId: StringParameter.valueForStringParameter(
          this,
          SHARED_SSM_PARAMETERS.previewsDistributionId,
        ),
        domainName: StringParameter.valueForStringParameter(
          this,
          SHARED_SSM_PARAMETERS.previewsDistributionDomain,
        ),
      },
    );
    const keyPrefix = previewS3Prefix(props);
    new BucketDeployment(this, 'Deploy', {
      sources: [Source.asset(path.resolve(props.assetsPath))],
      destinationBucket: sharedBucket,
      destinationKeyPrefix: keyPrefix,
      prune: false,
      distribution: previewsDistribution,
      distributionPaths: [`/${keyPrefix}/*`],
      memoryLimit: BUCKET_DEPLOYMENT_MEMORY_MIB,
    });
    return `https://${previewHostname(props)}`;
  }
}
