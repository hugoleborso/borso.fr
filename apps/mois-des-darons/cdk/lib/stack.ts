import {
  agentReaderPrincipalArn,
  apiPublicOrigin,
  frontendOrigin,
  type IDsqlCluster,
  isProductionStage,
  PreviewableApp,
  type Stage,
} from '@borso/infra';
import { Duration, RemovalPolicy, Stack } from 'aws-cdk-lib';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import {
  BlockPublicAccess,
  Bucket,
  BucketEncryption,
  HttpMethods,
  ObjectOwnership,
} from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';

const APP_SLUG = 'mois-des-darons';
const FIRST_ADMIN_PARAMETER = `/${APP_SLUG}/first-admin-pseudo`;
const PREVIEW_FIRST_ADMIN_PSEUDO = 'Grand Daron';

const READER_TABLE_BLOCKLIST = [
  'account_attempt',
  'auth_account',
  'auth_oauth_access_token',
  'auth_oauth_client',
  'auth_oauth_refresh_token',
  'auth_passkey',
  'auth_session',
  'auth_signing_secret',
  'auth_verification',
  'board',
  'board_version',
  'push_subscription',
  'vapid_key_pair',
];

const ASSISTANT_PATH_PATTERNS = [
  '/mcp',
  '/oauth/authorize',
  '/oauth/token',
  '/oauth/register',
  '/oauth/revoke',
  '/.well-known/oauth-*',
];

const PHOTO_UPLOAD_CORS_MAX_AGE_SECONDS = 300;
const ABORT_MULTIPART_UPLOAD_DAYS = 1;

export interface ErrorReportingProject {
  readonly dsn: string;
  readonly release?: string;
}

export interface BuildMoisDesDaronsAppStackProps {
  readonly scope: Construct;
  readonly stage: Stage;
  readonly prNumber?: number;
  readonly domainName: string | undefined;
  readonly assetsPath: string;
  readonly apiEntry: string;
  readonly migrationsPath: string;
  readonly cluster: IDsqlCluster;
  readonly errorReporting?: ErrorReportingProject;
}

function buildErrorReportingEnvironment(
  project: ErrorReportingProject | undefined,
): Record<string, string> {
  if (project === undefined) return {};
  return {
    SENTRY_DSN: project.dsn,
    ...(project.release === undefined ? {} : { SENTRY_RELEASE: project.release }),
  };
}

function readNameContext(props: BuildMoisDesDaronsAppStackProps): {
  readonly app: string;
  readonly stage: Stage;
  readonly prNumber?: number;
} {
  return {
    app: APP_SLUG,
    stage: props.stage,
    ...(props.prNumber === undefined ? {} : { prNumber: props.prNumber }),
  };
}

function namePhotosBucket(props: BuildMoisDesDaronsAppStackProps): string {
  const pullRequestSuffix = props.prNumber === undefined ? '' : `-${props.prNumber}`;
  return `${APP_SLUG}-${props.stage}-photos${pullRequestSuffix}-${Stack.of(props.scope).account}`;
}

function createPhotosBucket(props: BuildMoisDesDaronsAppStackProps, siteOrigin: string): Bucket {
  const isProduction = isProductionStage(props.stage);
  return new Bucket(props.scope, 'PhotosBucket', {
    bucketName: namePhotosBucket(props),
    encryption: BucketEncryption.S3_MANAGED,
    blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
    objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
    removalPolicy: isProduction ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    autoDeleteObjects: !isProduction,
    cors: [
      {
        allowedMethods: [HttpMethods.PUT],
        allowedOrigins: [siteOrigin],
        allowedHeaders: ['*'],
        maxAge: PHOTO_UPLOAD_CORS_MAX_AGE_SECONDS,
      },
    ],
    lifecycleRules: [
      { abortIncompleteMultipartUploadAfter: Duration.days(ABORT_MULTIPART_UPLOAD_DAYS) },
    ],
  });
}

function allowReadingFirstAdmin(scope: Construct): PolicyStatement {
  return new PolicyStatement({
    effect: Effect.ALLOW,
    actions: ['ssm:GetParameter'],
    resources: [
      Stack.of(scope).formatArn({
        service: 'ssm',
        resource: 'parameter',
        resourceName: FIRST_ADMIN_PARAMETER.slice(1),
      }),
    ],
  });
}

// @FollowsBlueprint app-cdk-stack
export function buildMoisDesDaronsAppStack(props: BuildMoisDesDaronsAppStackProps): void {
  const isProduction = isProductionStage(props.stage);
  const nameContext = readNameContext(props);
  const siteOrigin = frontendOrigin(nameContext, props.domainName);
  const photosBucket = createPhotosBucket(props, siteOrigin);

  const previewableApp = new PreviewableApp(props.scope, 'App', {
    ...nameContext,
    ...(props.domainName === undefined ? {} : { domainName: props.domainName }),
    frontend: { distPath: props.assetsPath, bucketNameSuffix: 'account' },
    api: {
      entry: props.apiEntry,
      extraPathPatterns: ASSISTANT_PATH_PATTERNS,
      environment: {
        PHOTOS_BUCKET: photosBucket.bucketName,
        OAUTH_ISSUER: apiPublicOrigin(nameContext, props.domainName),
        OAUTH_CONSENT_ORIGIN: siteOrigin,
        ...(isProduction
          ? { FIRST_ADMIN_PARAMETER }
          : { FIRST_ADMIN_PSEUDO: PREVIEW_FIRST_ADMIN_PSEUDO }),
        ...buildErrorReportingEnvironment(props.errorReporting),
      },
    },
    database: {
      migrationsPath: props.migrationsPath,
      cluster: props.cluster,
      ...(isProduction
        ? {
            readerPrincipalArns: [agentReaderPrincipalArn(props.scope)],
            readerTableBlocklist: READER_TABLE_BLOCKLIST,
          }
        : {}),
    },
  });

  const handler = previewableApp.api?.handler;
  if (handler === undefined) return;
  photosBucket.grantPut(handler);
  photosBucket.grantRead(handler);
  if (isProduction) handler.addToRolePolicy(allowReadingFirstAdmin(props.scope));
}
