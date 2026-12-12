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
import type { IFunction } from 'aws-cdk-lib/aws-lambda';
import { Schedule, ScheduleExpression, ScheduleTargetInput } from 'aws-cdk-lib/aws-scheduler';
import { LambdaInvoke } from 'aws-cdk-lib/aws-scheduler-targets';
import {
  BlockPublicAccess,
  Bucket,
  BucketEncryption,
  HttpMethods,
  ObjectOwnership,
} from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';
import { REGISTRATION_SWEEP_JOB } from '../../api/src/helpers/lambda-event/lambda-event.core.js';

const APP_SLUG = 'last-loop-lepin';
const PHOTOS_CDN_PROD_HOSTNAME = 'photos-cdn.borso.fr';

const SECRET_TABLES = [
  'admin_credentials',
  'admin_sessions',
  'auth_attempts',
  'accounts',
  'account_sessions',
];

const REGISTRATION_TABLES = [
  'edition_participant_claims',
  'shotgun_requests',
  'payment_reference_claims',
  'teams',
  'team_members',
  'waiver_acceptances',
];

const PUSH_TABLES = ['push_subscriptions', 'follows', 'notification_deliveries', 'vapid_key_pair'];

const PUSH_TABLES_HIDDEN_FROM_THE_READER = ['push_subscriptions', 'follows', 'vapid_key_pair'];

const REGISTRATION_SWEEP_INTERVAL = Duration.minutes(1);
const REGISTRATION_SWEEP_RETRY_ATTEMPTS = 0;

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

function requireProductionSetting(value: string | undefined, settingSource: string): string {
  if (value === undefined) {
    throw new Error(`${APP_SLUG}: prod needs ${settingSource}, or nobody can open the admin.`);
  }
  return value;
}

type SignInStage = 'production' | 'preview';

const SIGN_IN_ENVIRONMENT_BY_STAGE: Readonly<
  Record<SignInStage, (props: BuildLastLoopLepinAppStackProps) => Record<string, string>>
> = {
  production: (props) => ({
    GOOGLE_CLIENT_ID: requireProductionSetting(
      props.googleClientId,
      'the googleClientId:prod context value in cdk.json',
    ),
    ORGANISER_BOOTSTRAP_EMAILS: requireProductionSetting(
      props.organiserBootstrapEmails,
      'the LAST_LOOP_LEPIN_ORGANISER_EMAILS repository variable',
    ),
  }),
  preview: (props) => ({
    ...(props.googleClientId === undefined ? {} : { GOOGLE_CLIENT_ID: props.googleClientId }),
    ORGANISER_BOOTSTRAP_EMAILS: props.organiserBootstrapEmails ?? PREVIEW_ORGANISER_EMAIL,
  }),
};

function scheduleRegistrationSweep(scope: Construct, apiHandler: IFunction): void {
  new Schedule(scope, 'RegistrationSweepSchedule', {
    description:
      'Expires unpaid seats, hands them to the waitlist and sends the registration pushes',
    schedule: ScheduleExpression.rate(REGISTRATION_SWEEP_INTERVAL),
    target: new LambdaInvoke(apiHandler, {
      input: ScheduleTargetInput.fromObject({ job: REGISTRATION_SWEEP_JOB }),
      retryAttempts: REGISTRATION_SWEEP_RETRY_ATTEMPTS,
    }),
  });
}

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
            readerTableBlocklist: [...SECRET_TABLES, ...PUSH_TABLES_HIDDEN_FROM_THE_READER],
          }
        : {
            cloneFromSchema: {
              sourceSchemaName: 'prod',
              tableBlocklist: [...SECRET_TABLES, ...REGISTRATION_TABLES, ...PUSH_TABLES],
              columnsToNullify: {
                runners: ['photo_key'],
                edition_settings: ['payee_iban', 'wero_handle'],
              },
            },
          }),
    },
  });

  if (previewableApp.api === undefined) return;
  photosBucket.grantPut(previewableApp.api.handler);
  photosBucket.grantRead(previewableApp.api.handler);
  if (isProduction) scheduleRegistrationSweep(props.scope, previewableApp.api.handler);
}
