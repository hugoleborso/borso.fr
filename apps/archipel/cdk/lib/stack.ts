import {
  frontendOrigin,
  type IDsqlCluster,
  PreviewableApp,
  type Stage,
  WebSocketChannel,
} from '@borso/infra';
import { Stack } from 'aws-cdk-lib';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';

const APP_SLUG = 'archipel';
const APP_CONSTRUCT_ID = 'App';
const REALTIME_CONSTRUCT_ID = 'Realtime';
const WEBSOCKET_CALLBACK_URL_VARIABLE = 'WEBSOCKET_CALLBACK_URL';
const WEBSOCKET_CLIENT_URL_VARIABLE = 'WEBSOCKET_CLIENT_URL';
const DSQL_ENDPOINT_VARIABLE = 'DSQL_ENDPOINT';
const DSQL_SCHEMA_VARIABLE = 'DSQL_SCHEMA';
const DSQL_ROLE_VARIABLE = 'DSQL_ROLE';
const ERROR_REPORTING_DSN_VARIABLE = 'SENTRY_DSN';
const ERROR_REPORTING_RELEASE_VARIABLE = 'SENTRY_RELEASE';
const RELYING_PARTY_ID_VARIABLE = 'WEBAUTHN_RELYING_PARTY_ID';
const SITE_ORIGIN_VARIABLE = 'WEBAUTHN_ORIGIN';
const GOOGLE_CLIENT_ID_VARIABLE = 'GOOGLE_CLIENT_ID';
const ACCOUNT_EMAIL_SENDER_VARIABLE = 'ACCOUNT_EMAIL_SENDER';
const ACCOUNT_EMAIL_DOMAIN = 'archipel.borso.fr';
const ACCOUNT_EMAIL_SENDER = `Archipel <compte@${ACCOUNT_EMAIL_DOMAIN}>`;
const SEND_EMAIL_ACTION = 'ses:SendEmail';

export interface ErrorReportingProject {
  readonly dsn: string;
  readonly release?: string;
}

export interface BuildArchipelAppStackProps {
  readonly scope: Construct;
  readonly stage: Stage;
  readonly prNumber?: number;
  readonly domainName: string | undefined;
  readonly assetsPath: string;
  readonly apiEntry: string;
  readonly websocketEntry: string;
  readonly migrationsPath: string;
  readonly cluster: IDsqlCluster;
  readonly errorReporting?: ErrorReportingProject;
  readonly googleClientId?: string;
}

function buildErrorReportingEnvironment(
  project: ErrorReportingProject | undefined,
): Record<string, string> {
  if (project === undefined) return {};
  return {
    [ERROR_REPORTING_DSN_VARIABLE]: project.dsn,
    ...(project.release === undefined
      ? {}
      : { [ERROR_REPORTING_RELEASE_VARIABLE]: project.release }),
  };
}

function buildAccountEnvironment(props: BuildArchipelAppStackProps): Record<string, string> {
  const origin = frontendOrigin(
    {
      app: APP_SLUG,
      stage: props.stage,
      ...(props.prNumber === undefined ? {} : { prNumber: props.prNumber }),
    },
    props.domainName,
  );
  return {
    [RELYING_PARTY_ID_VARIABLE]: new URL(origin).hostname,
    [SITE_ORIGIN_VARIABLE]: origin,
    [ACCOUNT_EMAIL_SENDER_VARIABLE]: ACCOUNT_EMAIL_SENDER,
    ...(props.googleClientId === undefined
      ? {}
      : { [GOOGLE_CLIENT_ID_VARIABLE]: props.googleClientId }),
  };
}

function allowAccountEmail(scope: Construct): PolicyStatement {
  const stack = Stack.of(scope);
  return new PolicyStatement({
    effect: Effect.ALLOW,
    actions: [SEND_EMAIL_ACTION],
    resources: [`arn:aws:ses:${stack.region}:${stack.account}:identity/${ACCOUNT_EMAIL_DOMAIN}`],
  });
}

// @FollowsBlueprint app-cdk-stack
export function buildArchipelAppStack(props: BuildArchipelAppStackProps): void {
  const errorReportingEnvironment = buildErrorReportingEnvironment(props.errorReporting);
  const previewableApp = new PreviewableApp(props.scope, APP_CONSTRUCT_ID, {
    app: APP_SLUG,
    stage: props.stage,
    ...(props.prNumber === undefined ? {} : { prNumber: props.prNumber }),
    ...(props.domainName === undefined ? {} : { domainName: props.domainName }),
    frontend: { distPath: props.assetsPath, bucketNameSuffix: 'account' },
    api: {
      entry: props.apiEntry,
      environment: { ...errorReportingEnvironment, ...buildAccountEnvironment(props) },
    },
    database: { migrationsPath: props.migrationsPath, cluster: props.cluster },
  });

  const database = previewableApp.database;
  const channel = new WebSocketChannel(props.scope, REALTIME_CONSTRUCT_ID, {
    app: APP_SLUG,
    stage: props.stage,
    ...(props.prNumber === undefined ? {} : { prNumber: props.prNumber }),
    entry: props.websocketEntry,
    environment: {
      ...errorReportingEnvironment,
      ...(database === undefined
        ? {}
        : {
            [DSQL_ENDPOINT_VARIABLE]: database.clusterEndpoint,
            [DSQL_SCHEMA_VARIABLE]: database.schemaName,
            [DSQL_ROLE_VARIABLE]: database.apiRoleName,
          }),
    },
  });
  database?.grantConnect(channel.handler);
  channel.grantManageConnections(channel.handler);

  if (previewableApp.api !== undefined) {
    previewableApp.api.handler.addEnvironment(WEBSOCKET_CALLBACK_URL_VARIABLE, channel.callbackUrl);
    previewableApp.api.handler.addEnvironment(WEBSOCKET_CLIENT_URL_VARIABLE, channel.clientUrl);
    channel.grantManageConnections(previewableApp.api.handler);
    previewableApp.api.handler.addToRolePolicy(allowAccountEmail(props.scope));
  }
}
