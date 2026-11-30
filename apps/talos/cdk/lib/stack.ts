import { type IDsqlCluster, PreviewableApp } from '@borso/infra';
import { Stack } from 'aws-cdk-lib';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';
import { TalosExportJob } from './constructs/export-job.js';

const APP_SLUG = 'talos';
const GITHUB_REPOSITORY = 'hugoleborso/talos';
const SECRETS_PARAMETER_PREFIX = '/talos/';
const SECRETS_PARAMETER_ACTIONS = ['ssm:GetParameter', 'ssm:GetParameters'];
const API_TIMEOUT_SECONDS = 29;
const ASSISTANT_PATH_PATTERNS = [
  '/mcp',
  '/oauth/authorize',
  '/oauth/authorize/*',
  '/oauth/token',
  '/oauth/register',
  '/oauth/revoke',
  '/.well-known/oauth-*',
];

export interface BuildTalosAppStackProps {
  readonly scope: Construct;
  readonly domainName: string;
  readonly assetsPath: string;
  readonly apiEntry: string;
  readonly exportEntry: string;
  readonly migrationsPath: string;
  readonly cluster: IDsqlCluster;
  readonly errorReportingDsn?: string;
  readonly release?: string;
}

// @FollowsBlueprint app-cdk-stack
export function buildTalosAppStack(props: BuildTalosAppStackProps): void {
  const talosApp = new PreviewableApp(props.scope, 'App', {
    app: APP_SLUG,
    stage: 'prod',
    domainName: props.domainName,
    frontend: { distPath: props.assetsPath, bucketNameSuffix: 'account' },
    api: {
      entry: props.apiEntry,
      timeoutSeconds: API_TIMEOUT_SECONDS,
      extraPathPatterns: ASSISTANT_PATH_PATTERNS,
      environment: {
        GITHUB_REPO: GITHUB_REPOSITORY,
        TALOS_SSM_PREFIX: SECRETS_PARAMETER_PREFIX,
        TALOS_RP_ID: props.domainName,
        OAUTH_ISSUER: `https://${props.domainName}`,
        ...(props.errorReportingDsn === undefined ? {} : { SENTRY_DSN: props.errorReportingDsn }),
        ...(props.errorReportingDsn === undefined || props.release === undefined
          ? {}
          : { SENTRY_RELEASE: props.release }),
      },
    },
    database: { migrationsPath: props.migrationsPath, cluster: props.cluster },
  });

  talosApp.api?.handler.addToRolePolicy(
    new PolicyStatement({
      effect: Effect.ALLOW,
      actions: SECRETS_PARAMETER_ACTIONS,
      resources: [
        Stack.of(props.scope).formatArn({
          service: 'ssm',
          resource: 'parameter',
          resourceName: `${SECRETS_PARAMETER_PREFIX.slice(1)}*`,
        }),
      ],
    }),
  );

  new TalosExportJob(props.scope, 'Export', {
    domainName: props.domainName,
    handlerEntry: props.exportEntry,
  });
}
