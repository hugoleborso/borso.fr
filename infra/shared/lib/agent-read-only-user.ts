import { AGENT_READER_HANDLER_SLUG, AGENT_READER_IAM_USER } from '@borso/infra';
import { Stack } from 'aws-cdk-lib';
import { Effect, ManagedPolicy, Policy, PolicyStatement, User } from 'aws-cdk-lib/aws-iam';
import type { IBucket } from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';

const SCREENSHOT_KEYS = 'screenshots/*';

const WRITES_DENIED_EVERYWHERE = [
  'iam:*',
  'cloudformation:Create*',
  'cloudformation:Update*',
  'cloudformation:Delete*',
  'cloudformation:Execute*',
  's3:Delete*',
  'lambda:Create*',
  'lambda:Update*',
  'lambda:Delete*',
  'cloudfront:Create*',
  'cloudfront:Update*',
  'cloudfront:Delete*',
  'route53:Change*',
  'route53:Create*',
  'route53:Delete*',
  'dsql:*',
];

interface AgentReadOnlyUserProps {
  readonly previewsBucket: IBucket;
}

function readerFunctionsArn(scope: Construct): string {
  const { region, account } = Stack.of(scope);
  return `arn:aws:lambda:${region}:${account}:function:*-prod-${AGENT_READER_HANDLER_SLUG}*`;
}

export function grantAgentReadOnlyUser(scope: Construct, props: AgentReadOnlyUserProps): void {
  const user = User.fromUserName(scope, 'AgentReadOnlyUser', AGENT_READER_IAM_USER);
  const screenshots = props.previewsBucket.arnForObjects(SCREENSHOT_KEYS);
  const readers = readerFunctionsArn(scope);
  new Policy(scope, 'AgentWriteDeny', {
    policyName: `${AGENT_READER_IAM_USER}-write-deny`,
    users: [user],
    statements: [
      new PolicyStatement({
        sid: 'DenyEverythingElse',
        effect: Effect.DENY,
        actions: WRITES_DENIED_EVERYWHERE,
        resources: ['*'],
      }),
      new PolicyStatement({
        sid: 'DenyS3WritesOutsideTheScreenshotPrefix',
        effect: Effect.DENY,
        actions: ['s3:Put*'],
        notResources: [screenshots],
      }),
    ],
  });
  new Policy(scope, 'AgentScreenshotsPublish', {
    policyName: `${AGENT_READER_IAM_USER}-screenshots-publish`,
    users: [user],
    statements: [
      new PolicyStatement({
        sid: 'PublishValidationScreenshots',
        actions: ['s3:PutObject'],
        resources: [screenshots],
      }),
    ],
  });
  new ManagedPolicy(scope, 'AgentProductionReaders', {
    managedPolicyName: `${AGENT_READER_IAM_USER}-agent-readers`,
    users: [user],
    statements: [
      new PolicyStatement({
        sid: 'InvokeTheProductionReaders',
        actions: ['lambda:InvokeFunction'],
        resources: [readers],
      }),
      new PolicyStatement({
        sid: 'DenyLambdaInvokeOutsideTheReaders',
        effect: Effect.DENY,
        actions: ['lambda:Invoke*'],
        notResources: [readers],
      }),
      new PolicyStatement({
        sid: 'DenyEveryLambdaActionOnTheReadersButInvoke',
        effect: Effect.DENY,
        notActions: ['lambda:InvokeFunction'],
        resources: [readers],
      }),
    ],
  });
}
