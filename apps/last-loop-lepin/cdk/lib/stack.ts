import {
  agentReaderPrincipalArn,
  frontendOrigin,
  type IDsqlCluster,
  isProductionStage,
  PhotosCdn,
  PreviewableApp,
  type Stage,
} from '@borso/infra';
import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import {
  BlockPublicAccess,
  Bucket,
  BucketEncryption,
  HttpMethods,
  ObjectOwnership,
} from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';

const APP_SLUG = 'last-loop-lepin';
const PHOTOS_CDN_PROD_HOSTNAME = 'photos-cdn.borso.fr';

const SECRET_TABLES = [
  'admin_credentials',
  'admin_sessions',
  'auth_attempts',
  'accounts',
  'account_sessions',
];

const PREVIEW_ORGANISER_EMAIL = 'organiser@last-loop-lepin.test';

const PHOTO_UPLOAD_CORS_MAX_AGE_SECONDS = 300;
const ABORT_MULTIPART_UPLOAD_DAYS = 1;

function requirePreviewSuffix(prNumber: number | undefined): string {
  if (prNumber === undefined) {
    throw new Error(`${APP_SLUG}: a non-production stage requires prNumber.`);
  }
  return `pr-${prNumber}`;
}

const SOURCE_MAPPED_STACK_TRACES = '--enable-source-maps';

export interface ErrorReportingProject {
  readonly dsn: string;
  readonly release?: string;
}

function buildErrorReportingEnvironment(
  project: ErrorReportingProject | undefined,
): Record<string, string> {
  if (project === undefined) return {};
  return {
    SENTRY_DSN: project.dsn,
    NODE_OPTIONS: SOURCE_MAPPED_STACK_TRACES,
    ...(project.release === undefined ? {} : { SENTRY_RELEASE: project.release }),
  };
}

export interface BuildLastLoopLepinAppStackProps {
  readonly scope: Construct;
  readonly stage: Stage;
  readonly prNumber?: number;
  readonly domainName: string | undefined;
  readonly assetsPath: string;
  readonly apiEntry: string;
  readonly migrationsPath: string;
  readonly cluster: IDsqlCluster;
  readonly errorReporting?: ErrorReportingProject;
  readonly googleClientId?: string;
  readonly organiserBootstrapEmails?: string;
}

function requireProductionSetting(value: string | undefined, contextKey: string): string {
  if (value === undefined) {
    throw new Error(
      `${APP_SLUG}: prod needs the ${contextKey} context value in cdk.json, or nobody can open the admin.`,
    );
  }
  return value;
}

type SignInStage = 'production' | 'preview';

const SIGN_IN_ENVIRONMENT_BY_STAGE: Readonly<
  Record<SignInStage, (props: BuildLastLoopLepinAppStackProps) => Record<string, string>>
> = {
  production: (props) => ({
    GOOGLE_CLIENT_ID: requireProductionSetting(props.googleClientId, 'googleClientId:prod'),
    ORGANISER_BOOTSTRAP_EMAILS: requireProductionSetting(
      props.organiserBootstrapEmails,
      'organiserBootstrapEmails:prod',
    ),
  }),
  preview: (props) => ({
    ...(props.googleClientId === undefined ? {} : { GOOGLE_CLIENT_ID: props.googleClientId }),
    ORGANISER_BOOTSTRAP_EMAILS: props.organiserBootstrapEmails ?? PREVIEW_ORGANISER_EMAIL,
  }),
};

// @FollowsBlueprint app-cdk-stack
export function buildLastLoopLepinAppStack(props: BuildLastLoopLepinAppStackProps): void {
  const photosBucket = new Bucket(props.scope, 'PhotosBucket', {
    bucketName: `${APP_SLUG}-${props.stage}-photos${props.prNumber === undefined ? '' : `-${props.prNumber}`}`,
    encryption: BucketEncryption.S3_MANAGED,
    blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
    objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
    removalPolicy: props.stage === 'prod' ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    autoDeleteObjects: props.stage !== 'prod',
    cors: [
      {
        allowedMethods: [HttpMethods.PUT, HttpMethods.GET],
        allowedOrigins: ['*'],
        allowedHeaders: ['*'],
        maxAge: PHOTO_UPLOAD_CORS_MAX_AGE_SECONDS,
      },
    ],
    lifecycleRules: [
      { abortIncompleteMultipartUploadAfter: Duration.days(ABORT_MULTIPART_UPLOAD_DAYS) },
    ],
  });

  const isProduction = isProductionStage(props.stage);
  const signInStage: SignInStage = isProduction ? 'production' : 'preview';
  const photosCdnHostname = isProduction
    ? PHOTOS_CDN_PROD_HOSTNAME
    : `${APP_SLUG}-${requirePreviewSuffix(props.prNumber)}-photos.preview.borso.fr`;
  const photosCdn = new PhotosCdn(props.scope, 'PhotosCdn', {
    app: APP_SLUG,
    stage: props.stage,
    ...(props.prNumber === undefined ? {} : { prNumber: props.prNumber }),
    bucket: photosBucket,
    hostname: photosCdnHostname,
  });

  const previewableApp = new PreviewableApp(props.scope, 'App', {
    app: APP_SLUG,
    stage: props.stage,
    ...(props.prNumber === undefined ? {} : { prNumber: props.prNumber }),
    ...(props.domainName === undefined ? {} : { domainName: props.domainName }),
    frontend: { distPath: props.assetsPath },
    api: {
      entry: props.apiEntry,
      environment: {
        PHOTOS_BUCKET: photosBucket.bucketName,
        PHOTOS_CDN_HOST: photosCdn.hostname,
        ALLOWED_ORIGIN: frontendOrigin(
          { app: APP_SLUG, stage: props.stage, prNumber: props.prNumber },
          props.domainName,
        ),
        ...buildErrorReportingEnvironment(props.errorReporting),
        ...SIGN_IN_ENVIRONMENT_BY_STAGE[signInStage](props),
      },
    },
    database: {
      migrationsPath: props.migrationsPath,
      cluster: props.cluster,
      ...(isProduction
        ? {
            readerPrincipalArns: [agentReaderPrincipalArn(props.scope)],
            readerTableBlocklist: SECRET_TABLES,
          }
        : {
            cloneFromSchema: {
              sourceSchemaName: 'prod',
              tableBlocklist: SECRET_TABLES,
              columnsToNullify: {
                runners: ['photo_key'],
                edition_settings: ['payee_iban', 'wero_handle'],
              },
            },
          }),
    },
  });

  if (previewableApp.api !== undefined) {
    photosBucket.grantPut(previewableApp.api.handler);
    photosBucket.grantRead(previewableApp.api.handler);
  }
}
