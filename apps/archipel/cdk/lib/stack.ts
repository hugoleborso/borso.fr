import { type IDsqlCluster, PreviewableApp, type Stage } from '@borso/infra';
import type { Construct } from 'constructs';

const APP_SLUG = 'archipel';
const APP_CONSTRUCT_ID = 'App';

export interface BuildArchipelAppStackProps {
  readonly scope: Construct;
  readonly stage: Stage;
  readonly prNumber?: number;
  readonly domainName: string | undefined;
  readonly assetsPath: string;
  readonly apiEntry: string;
  readonly migrationsPath: string;
  readonly cluster: IDsqlCluster;
}

// @FollowsBlueprint app-cdk-stack
export function buildArchipelAppStack(props: BuildArchipelAppStackProps): void {
  new PreviewableApp(props.scope, APP_CONSTRUCT_ID, {
    app: APP_SLUG,
    stage: props.stage,
    ...(props.prNumber === undefined ? {} : { prNumber: props.prNumber }),
    ...(props.domainName === undefined ? {} : { domainName: props.domainName }),
    frontend: { distPath: props.assetsPath, bucketNameSuffix: 'account' },
    api: { entry: props.apiEntry },
    database: { migrationsPath: props.migrationsPath, cluster: props.cluster },
  });
}
