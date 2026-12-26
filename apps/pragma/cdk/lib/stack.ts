import {
  agentReaderPrincipalArn,
  apiPublicOrigin,
  frontendOrigin,
  type IDsqlCluster,
  isProductionStage,
  PreviewableApp,
  type SourceMapUpload,
  type Stage,
  type StaticSiteCustomDomain,
  WebSocketChannel,
} from '@borso/infra';
import { Duration, RemovalPolicy, Stack, TimeZone } from 'aws-cdk-lib';
import { Schedule, ScheduleExpression, ScheduleTargetInput } from 'aws-cdk-lib/aws-scheduler';
import { LambdaInvoke } from 'aws-cdk-lib/aws-scheduler-targets';
import {
  BlockPublicAccess,
  Bucket,
  BucketEncryption,
  HttpMethods,
  ObjectOwnership,
} from 'aws-cdk-lib/aws-s3';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import type { IFunction } from 'aws-cdk-lib/aws-lambda';
import type { Construct } from 'constructs';
import { PRAGMA_REQUEST_HEADER_NAMES } from '../../domain/request-headers.core.js';
import { STREAK_REMINDER_JOB } from '../../domain/scheduled-job.core.js';

const API_TIMEOUT_SECONDS = 20;
const APP_SLUG = 'pragma';
const SPOTIFY_CALLBACK_PATH = '/api/spotify/callback';
const SPOTIFY_CREDENTIALS_PARAMETER = `/${APP_SLUG}/spotify-credentials`;

const SECRET_TABLES_REPLACED_ON_PREVIEW = ['app_config', 'member_credential', 'auth_account'];
const SECRET_TABLES_BLOCKED_ON_PREVIEW = [
  'assistant_authorization_code',
  'assistant_client',
  'assistant_grant',
  'assistant_grant_use',
  'auth_attempt',
  'auth_oauth_access_token',
  'auth_oauth_client',
  'auth_oauth_client_assertion',
  'auth_oauth_client_resource',
  'auth_oauth_consent',
  'auth_oauth_refresh_token',
  'auth_oauth_resource',
  'auth_passkey',
  'auth_session',
  'auth_signing_secret',
  'auth_verification',
  'calendar_feed',
  'concert_registration',
  'idempotent_write',
  'member_calendar_feed',
  'member_passkey',
  'push_subscription',
  'realtime_connection',
  'spotify_connection',
  'vapid_key_pair',
  'webauthn_challenge',
];
const BALLOT_TOKEN_TABLES = ['audience_suggestion', 'audience_vote'];
const SIGN_IN_TABLES_CLONED_ON_PREVIEW = ['auth_user'];
const READER_TABLE_BLOCKLIST = [
  ...SECRET_TABLES_REPLACED_ON_PREVIEW,
  ...SECRET_TABLES_BLOCKED_ON_PREVIEW,
  ...BALLOT_TOKEN_TABLES,
  ...SIGN_IN_TABLES_CLONED_ON_PREVIEW,
];

const ASSISTANT_PATH_PATTERNS = [
  '/mcp',
  '/oauth/authorize',
  '/oauth/token',
  '/oauth/register',
  '/oauth/revoke',
  '/.well-known/oauth-*',
];

const PRODUCTION_STAGE: Stage = 'prod';
const PRODUCTION_READABLE_OBJECT_KEYS = ['take/*', 'poster/*'] as const;

const STREAK_REMINDER_HOUR = '20';
const STREAK_REMINDER_MINUTE = '0';
const STREAK_REMINDER_MAX_EVENT_AGE = Duration.hours(1);
const STREAK_REMINDER_RETRY_ATTEMPTS = 2;

const REALTIME_CONSTRUCT_ID = 'Realtime';
const WEBSOCKET_CALLBACK_URL_VARIABLE = 'WEBSOCKET_CALLBACK_URL';
const WEBSOCKET_CLIENT_URL_VARIABLE = 'WEBSOCKET_CLIENT_URL';
const DSQL_ENDPOINT_VARIABLE = 'DSQL_ENDPOINT';
const DSQL_SCHEMA_VARIABLE = 'DSQL_SCHEMA';
const DSQL_ROLE_VARIABLE = 'DSQL_ROLE';

const CHART_UPLOAD_CORS_MAX_AGE_SECONDS = 300;
const ABORT_MULTIPART_UPLOAD_DAYS = 1;

export interface ErrorReportingProject {
  readonly dsn: string;
  readonly release?: string;
}

export interface BuildPragmaAppStackProps {
  readonly scope: Construct;
  readonly stage: Stage;
  readonly prNumber?: number;
  readonly domainName: string | undefined;
  readonly customDomain?: StaticSiteCustomDomain;
  readonly passkeyRelyingPartyId?: string;
  readonly assetsPath: string;
  readonly apiEntry: string;
  readonly websocketEntry: string;
  readonly migrationsPath: string;
  readonly cluster: IDsqlCluster;
  readonly errorReporting?: ErrorReportingProject;
  readonly sourceMapUpload?: SourceMapUpload | undefined;
}

interface SiteOrigin {
  readonly origin: string;
  readonly relyingPartyId: string;
}

const SOURCE_MAPPED_STACK_TRACES = '--enable-source-maps';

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

function readNameContext(props: BuildPragmaAppStackProps): {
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

function nameUploadsBucket(stage: Stage, prNumber: number | undefined): string {
  return `${APP_SLUG}-${stage}-uploads${prNumber === undefined ? '' : `-${prNumber}`}`;
}

function readSiteOrigin(props: BuildPragmaAppStackProps): SiteOrigin {
  const origin = frontendOrigin(readNameContext(props), props.domainName);
  return { origin, relyingPartyId: props.passkeyRelyingPartyId ?? new URL(origin).hostname };
}

function addRealtimeChannel(props: BuildPragmaAppStackProps, previewableApp: PreviewableApp): void {
  const database = previewableApp.database;
  const channel = new WebSocketChannel(props.scope, REALTIME_CONSTRUCT_ID, {
    ...readNameContext(props),
    entry: props.websocketEntry,
    ...(database === undefined
      ? {}
      : {
          environment: {
            [DSQL_ENDPOINT_VARIABLE]: database.clusterEndpoint,
            [DSQL_SCHEMA_VARIABLE]: database.schemaName,
            [DSQL_ROLE_VARIABLE]: database.apiRoleName,
          },
        }),
  });
  database?.grantConnect(channel.handler);
  if (previewableApp.api === undefined) return;
  previewableApp.api.handler.addEnvironment(WEBSOCKET_CALLBACK_URL_VARIABLE, channel.callbackUrl);
  previewableApp.api.handler.addEnvironment(WEBSOCKET_CLIENT_URL_VARIABLE, channel.clientUrl);
  channel.grantManageConnections(previewableApp.api.handler);
}

function scheduleStreakReminder(scope: Construct, apiHandler: IFunction): void {
  new Schedule(scope, 'StreakReminderSchedule', {
    description: 'Pushes the 20:00 Europe/Paris streak reminder (ADR-2026-10-29T1139)',
    schedule: ScheduleExpression.cron({
      minute: STREAK_REMINDER_MINUTE,
      hour: STREAK_REMINDER_HOUR,
      timeZone: TimeZone.EUROPE_PARIS,
    }),
    target: new LambdaInvoke(apiHandler, {
      input: ScheduleTargetInput.fromObject({ job: STREAK_REMINDER_JOB }),
      maxEventAge: STREAK_REMINDER_MAX_EVENT_AGE,
      retryAttempts: STREAK_REMINDER_RETRY_ATTEMPTS,
    }),
  });
}

/**
 * @Blueprint app-cdk-stack
 * @BlueprintName Application CDK Stack
 * @BlueprintUsage Use for the module that composes the shared constructs into the infrastructure of one application.
 * @BlueprintDescription A plain function taking its scope in the props rather than a subclass of `Stack`, so the entry point keeps the stack identity and a test can synthesise the composition into a throwaway stack; it declares the resources the application owns itself first, hands them to `PreviewableApp` through conditional spreads so an absent prop is never passed as an explicit `undefined`, and grants the Lambda its bucket access afterwards from the construct's own handler.
 */
export function buildPragmaAppStack(props: BuildPragmaAppStackProps): void {
  const isProduction = isProductionStage(props.stage);
  const uploadsBucket = new Bucket(props.scope, 'UploadsBucket', {
    bucketName: nameUploadsBucket(props.stage, props.prNumber),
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
        maxAge: CHART_UPLOAD_CORS_MAX_AGE_SECONDS,
      },
    ],
    lifecycleRules: [
      { abortIncompleteMultipartUploadAfter: Duration.days(ABORT_MULTIPART_UPLOAD_DAYS) },
    ],
  });

  const siteOrigin = readSiteOrigin(props);
  const publicApiOrigin = apiPublicOrigin(readNameContext(props), props.domainName);
  const productionUploadsBucket = isProduction
    ? undefined
    : Bucket.fromBucketName(
        props.scope,
        'ProductionUploadsBucket',
        nameUploadsBucket(PRODUCTION_STAGE, undefined),
      );

  const previewableApp = new PreviewableApp(props.scope, 'App', {
    app: APP_SLUG,
    stage: props.stage,
    ...(props.prNumber === undefined ? {} : { prNumber: props.prNumber }),
    ...(props.domainName === undefined ? {} : { domainName: props.domainName }),
    ...(props.customDomain === undefined ? {} : { customDomain: props.customDomain }),
    frontend: { distPath: props.assetsPath },
    api: {
      entry: props.apiEntry,
      timeoutSeconds: API_TIMEOUT_SECONDS,
      extraPathPatterns: ASSISTANT_PATH_PATTERNS,
      requestHeaders: PRAGMA_REQUEST_HEADER_NAMES,
      ...(props.sourceMapUpload === undefined ? {} : { sourceMapUpload: props.sourceMapUpload }),
      environment: {
        UPLOADS_BUCKET: uploadsBucket.bucketName,
        WEBAUTHN_RELYING_PARTY_ID: siteOrigin.relyingPartyId,
        WEBAUTHN_ORIGIN: siteOrigin.origin,
        OAUTH_ISSUER: publicApiOrigin,
        OAUTH_CONSENT_ORIGIN: siteOrigin.origin,
        SPOTIFY_CREDENTIALS_PARAMETER,
        ...(isProduction
          ? { SPOTIFY_REDIRECT_URI: `${publicApiOrigin}${SPOTIFY_CALLBACK_PATH}` }
          : {}),
        ...(productionUploadsBucket === undefined
          ? {}
          : { PRODUCTION_UPLOADS_BUCKET: productionUploadsBucket.bucketName }),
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
        : {
            cloneFromSchema: {
              sourceSchemaName: 'prod',
              tableBlocklist: [...SECRET_TABLES_BLOCKED_ON_PREVIEW],
              tablesToReplace: [...SECRET_TABLES_REPLACED_ON_PREVIEW],
              columnsToNullify: { member: ['avatar_s3_key'] },
            },
          }),
    },
  });

  addRealtimeChannel(props, previewableApp);

  if (previewableApp.api !== undefined) {
    uploadsBucket.grantPut(previewableApp.api.handler);
    uploadsBucket.grantRead(previewableApp.api.handler);
    uploadsBucket.grantDelete(previewableApp.api.handler);
    if (productionUploadsBucket !== undefined) {
      previewableApp.api.handler.addToRolePolicy(
        new PolicyStatement({
          effect: Effect.ALLOW,
          actions: ['s3:GetObject'],
          resources: PRODUCTION_READABLE_OBJECT_KEYS.map((keys) =>
            productionUploadsBucket.arnForObjects(keys),
          ),
        }),
      );
    }
    if (isProduction) scheduleStreakReminder(props.scope, previewableApp.api.handler);
    previewableApp.api.handler.addToRolePolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['ssm:GetParameter'],
        resources: [
          Stack.of(props.scope).formatArn({
            service: 'ssm',
            resource: 'parameter',
            resourceName: SPOTIFY_CREDENTIALS_PARAMETER.slice(1),
          }),
        ],
      }),
    );
  }
}
