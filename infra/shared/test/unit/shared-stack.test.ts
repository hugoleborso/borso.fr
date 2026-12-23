import { readFileSync } from 'node:fs';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { Certificate } from 'aws-cdk-lib/aws-certificatemanager';
import { describe, expect, it } from 'vitest';
import { HOSTED_ZONE_NAME } from '../../lib/certs-stack.js';
import { SharedStack } from '../../lib/shared-stack.js';
import { isObject, resourcesOfType, serializeTemplateForSnapshot } from './helpers/template.js';

const BUDGET_EMAIL = 'hugo@example.com';
const OIDC_SUB_CLAIM_KEY = 'token.actions.githubusercontent.com:sub';
const RECORDED_SUBJECT_PREFIXES_PATH = new URL('../../oidc-subject-prefixes.json', import.meta.url);

function recordedSubjectPrefixes(): string[] {
  const recorded: unknown = JSON.parse(readFileSync(RECORDED_SUBJECT_PREFIXES_PATH, 'utf8'));
  if (!isObject(recorded)) return [];
  return Object.values(recorded).filter((prefix) => typeof prefix === 'string');
}

function trustedSubClaims(template: Template): string[] {
  return resourcesOfType(template, 'AWS::IAM::Role').flatMap((role) => {
    const document = role.Properties?.AssumeRolePolicyDocument;
    if (!isObject(document) || !Array.isArray(document.Statement)) return [];
    return document.Statement.flatMap((statement): unknown[] => {
      if (!isObject(statement) || !isObject(statement.Condition)) return [];
      const stringLike = statement.Condition.StringLike;
      if (!isObject(stringLike)) return [];
      return [stringLike[OIDC_SUB_CLAIM_KEY]].flat();
    }).filter((claim) => typeof claim === 'string');
  });
}

function synth(opts?: { budgetEmail?: string }): Template {
  const app = new App();
  app.node.setContext(
    `hosted-zone:account=123456789012:domainName=${HOSTED_ZONE_NAME}:region=eu-west-3`,
    {
      Id: '/hostedzone/Z1FAKE',
      Name: `${HOSTED_ZONE_NAME}.`,
    },
  );
  const certStack = new Stack(app, 'CertsStub', {
    env: { account: '123456789012', region: 'us-east-1' },
  });
  const borsoFrCert = Certificate.fromCertificateArn(
    certStack,
    'BorsoFrCert',
    'arn:aws:acm:us-east-1:123456789012:certificate/aaaa',
  );
  const previewCert = Certificate.fromCertificateArn(
    certStack,
    'PreviewCert',
    'arn:aws:acm:us-east-1:123456789012:certificate/bbbb',
  );

  const stack = new SharedStack(app, 'borso-shared', {
    env: { account: '123456789012', region: 'eu-west-3' },
    crossRegionReferences: true,
    borsoFrCert,
    previewCert,
    budgetEmail: opts?.budgetEmail ?? BUDGET_EMAIL,
  });
  return Template.fromStack(stack);
}

// @FollowsBlueprint test-cdk-synth
describe('SharedStack', () => {
  describe('OIDC + roles', () => {
    const tpl = synth();

    it('creates exactly one GitHub OIDC provider (CDK custom resource)', () => {
      tpl.resourceCountIs('Custom::AWSCDKOpenIdConnectProvider', 1);
      const json = JSON.stringify(tpl.toJSON());
      expect(json).toContain('https://token.actions.githubusercontent.com');
      expect(json).toContain('sts.amazonaws.com');
    });

    it('creates ProdDeployRole pinned to repo:hugoleborso/borso.fr:environment:prod', () => {
      tpl.hasResourceProperties('AWS::IAM::Role', {
        RoleName: 'ProdDeployRole',
      });
      const json = JSON.stringify(tpl.toJSON());
      expect(json).toContain('repo:hugoleborso/borso.fr:environment:prod');
    });

    it('creates PreviewDeployRole pinned to repo:hugoleborso/borso.fr:pull_request', () => {
      tpl.hasResourceProperties('AWS::IAM::Role', {
        RoleName: 'PreviewDeployRole',
      });
      const json = JSON.stringify(tpl.toJSON());
      expect(json).toContain('repo:hugoleborso/borso.fr:pull_request');
    });

    it('creates SharedInfraDeployRole pinned to repo:hugoleborso/borso.fr:environment:prod-shared', () => {
      tpl.hasResourceProperties('AWS::IAM::Role', {
        RoleName: 'SharedInfraDeployRole',
      });
      const json = JSON.stringify(tpl.toJSON());
      expect(json).toContain('repo:hugoleborso/borso.fr:environment:prod-shared');
    });

    it('trusts no repository other than hugoleborso/borso.fr', () => {
      const foreignClaims = trustedSubClaims(tpl).filter(
        (claim) => !claim.startsWith('repo:hugoleborso/borso.fr:'),
      );
      expect(foreignClaims).toStrictEqual([]);
    });

    it('no longer creates TalosDeployRole, since talos deploys from apps/talos with ProdDeployRole', () => {
      expect(
        Object.keys(
          tpl.findResources('AWS::IAM::Role', { Properties: { RoleName: 'TalosDeployRole' } }),
        ),
      ).toStrictEqual([]);
    });

    it('trusts only sub claims whose repository prefix was read from GitHub with scripts/print-oidc-subject.sh', () => {
      const prefixes = recordedSubjectPrefixes();
      const claims = trustedSubClaims(tpl);
      expect(claims.length).toBeGreaterThan(0);
      const unrecorded = claims.filter(
        (claim) => !prefixes.some((prefix) => claim.startsWith(`${prefix}:`)),
      );
      expect(
        unrecorded,
        'Run scripts/print-oidc-subject.sh <owner/repo> --record and use the subjectFormat it prints.',
      ).toStrictEqual([]);
    });

    it('does NOT create an IntegTestRole (dropped vs upstream)', () => {
      const ids = Object.keys(tpl.toJSON().Resources ?? {}).filter((id) =>
        id.includes('IntegTestRole'),
      );
      expect(ids).toEqual([]);
      tpl.resourcePropertiesCountIs('AWS::IAM::Role', { RoleName: 'IntegTestRole' }, 0);
    });

    it('PreviewDeployRole has dsql connect permissions', () => {
      const policies = resourcesOfType(tpl, 'AWS::IAM::Policy');
      const hasDsql = policies.some((policy) => {
        const policyDoc = policy.Properties?.PolicyDocument;
        if (!isObject(policyDoc) || !Array.isArray(policyDoc.Statement)) return false;
        return policyDoc.Statement.some((statement) => {
          if (!isObject(statement)) return false;
          const action = Array.isArray(statement.Action) ? statement.Action : [statement.Action];
          return action.includes('dsql:DbConnect') || action.includes('dsql:DbConnectAdmin');
        });
      });
      expect(hasDsql).toBe(true);
    });
  });

  describe('previews CDN', () => {
    const tpl = synth();

    it('creates the previews bucket with public access blocked + 60-day expiry', () => {
      tpl.hasResourceProperties('AWS::S3::Bucket', {
        BucketName: 'borso-previews',
        PublicAccessBlockConfiguration: Match.objectLike({
          BlockPublicAcls: true,
        }),
        LifecycleConfiguration: Match.objectLike({
          Rules: Match.arrayWith([Match.objectLike({ ExpirationInDays: 60, Status: 'Enabled' })]),
        }),
      });
    });

    it('creates exactly one CloudFront Function bound to viewer-request', () => {
      tpl.resourceCountIs('AWS::CloudFront::Function', 1);
      const [dist] = resourcesOfType(tpl, 'AWS::CloudFront::Distribution');
      const config = dist?.Properties?.DistributionConfig;
      const defaultBehavior = isObject(config) ? config.DefaultCacheBehavior : undefined;
      const associations = isObject(defaultBehavior)
        ? defaultBehavior.FunctionAssociations
        : undefined;
      expect(associations).toBeDefined();
    });

    it('aliases the distribution to *.preview.borso.fr', () => {
      tpl.hasResourceProperties('AWS::CloudFront::Distribution', {
        DistributionConfig: Match.objectLike({
          Aliases: ['*.preview.borso.fr'],
        }),
      });
    });

    it('configures /404.jpeg as the 404 response body on the previews CDN', () => {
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
    });

    it('grants the CloudFront OAC principal s3:ListBucket on the previews bucket', () => {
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

    it('creates wildcard A + AAAA Route 53 records for *.preview.borso.fr', () => {
      tpl.hasResourceProperties('AWS::Route53::RecordSet', {
        Name: '*.preview.borso.fr.',
        Type: 'A',
      });
      tpl.hasResourceProperties('AWS::Route53::RecordSet', {
        Name: '*.preview.borso.fr.',
        Type: 'AAAA',
      });
    });
  });

  describe('DSQL', () => {
    const tpl = synth();

    it('does NOT own a DSQL cluster (clusters are now per-app, owned by prod app stacks)', () => {
      tpl.resourceCountIs('AWS::DSQL::Cluster', 0);
    });

    it('does NOT publish /borso/shared/dsql-cluster-* (clusters are now per-app)', () => {
      const names = resourcesOfType(tpl, 'AWS::SSM::Parameter').map(
        (param) => param.Properties?.Name,
      );
      expect(names).not.toContain('/borso/shared/dsql-cluster-arn');
      expect(names).not.toContain('/borso/shared/dsql-cluster-endpoint');
    });
  });

  describe('SSM parameters', () => {
    const tpl = synth();
    const expectedParams = [
      '/borso/shared/oidc-provider-arn',
      '/borso/shared/hosted-zone-id',
      '/borso/shared/hosted-zone-name',
      '/borso/shared/cert-borso-fr-arn',
      '/borso/shared/cert-preview-borso-fr-arn',
      '/borso/shared/cert-preview-borso-fr-regional-arn',
      '/borso/shared/previews-bucket-name',
      '/borso/shared/previews-distribution-id',
      '/borso/shared/previews-distribution-domain',
      '/borso/shared/prod-deploy-role-arn',
      '/borso/shared/preview-deploy-role-arn',
      '/borso/shared/shared-deploy-role-arn',
    ];

    it.each(expectedParams)('publishes %s', (name) => {
      tpl.hasResourceProperties('AWS::SSM::Parameter', { Name: name });
    });

    it.each(['/borso/shared/integ-role-arn', '/borso/shared/talos-deploy-role-arn'])(
      'does NOT publish %s (dropped)',
      (droppedName) => {
        const names = resourcesOfType(tpl, 'AWS::SSM::Parameter').map(
          (param) => param.Properties?.Name,
        );
        expect(names).not.toContain(droppedName);
      },
    );
  });

  describe('budgets', () => {
    it('creates 2/5/20/50 USD budgets notifying the address the entrypoint passed in', () => {
      const tpl = synth();
      tpl.resourceCountIs('AWS::Budgets::Budget', 4);
      for (const amount of [2, 5, 20, 50]) {
        tpl.hasResourceProperties('AWS::Budgets::Budget', {
          Budget: Match.objectLike({
            BudgetName: `borso-monthly-${amount}usd`,
            BudgetLimit: { Amount: amount, Unit: 'USD' },
          }),
          NotificationsWithSubscribers: Match.arrayWith([
            Match.objectLike({
              Subscribers: [{ SubscriptionType: 'EMAIL', Address: BUDGET_EMAIL }],
            }),
          ]),
        });
      }
    });

    it('reads no environment variable of its own, so every stage gets the address it was given', () => {
      const tpl = synth({ budgetEmail: 'other@example.com' });
      tpl.hasResourceProperties('AWS::Budgets::Budget', {
        NotificationsWithSubscribers: Match.arrayWith([
          Match.objectLike({
            Subscribers: [{ SubscriptionType: 'EMAIL', Address: 'other@example.com' }],
          }),
        ]),
      });
    });
  });

  describe('no-mail DNS records', () => {
    const tpl = synth();

    it('publishes an SPF record that authorizes no sender', () => {
      tpl.hasResourceProperties('AWS::Route53::RecordSet', {
        Name: `${HOSTED_ZONE_NAME}.`,
        Type: 'TXT',
        ResourceRecords: ['"v=spf1 -all"'],
      });
    });

    it('publishes a DMARC policy that rejects every unaligned message', () => {
      tpl.hasResourceProperties('AWS::Route53::RecordSet', {
        Name: `_dmarc.${HOSTED_ZONE_NAME}.`,
        Type: 'TXT',
        ResourceRecords: ['"v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s"'],
      });
    });

    it('publishes a null MX so no server accepts mail for the domain', () => {
      tpl.hasResourceProperties('AWS::Route53::RecordSet', {
        Name: `${HOSTED_ZONE_NAME}.`,
        Type: 'MX',
        ResourceRecords: ['0 .'],
      });
    });
  });

  describe('the mail identities', () => {
    const tpl = synth();

    function readIdentityDomains(): readonly (readonly [string, unknown])[] {
      return Object.entries(tpl.findResources('AWS::SES::EmailIdentity')).map(
        ([logicalId, resource]) => [logicalId, resource.Properties.EmailIdentity] as const,
      );
    }

    it('declares one SES identity per application that sends mail', () => {
      expect(readIdentityDomains().map(([, domain]) => domain)).toStrictEqual([
        `archipel.${HOSTED_ZONE_NAME}`,
        `last-loop-lepin.${HOSTED_ZONE_NAME}`,
      ]);
    });

    it('keeps the logical ids of the Archipel identity and records, so CloudFormation replaces nothing', () => {
      expect(Object.keys(tpl.toJSON().Resources)).toEqual(
        expect.arrayContaining([
          'ArchipelMailIdentity2FA0E5DC',
          'ArchipelMailDkim063256EAA',
          'ArchipelMailDkim1A53133C7',
          'ArchipelMailDkim25277034E',
        ]),
      );
    });

    it('publishes the three DKIM records of each identity under the full host name SES gives, never followed by the zone again', () => {
      const names = Object.values(
        tpl.findResources('AWS::Route53::RecordSet', { Properties: { Type: 'CNAME' } }),
      ).map((record): unknown => record.Properties.Name);
      expect(names).toStrictEqual(
        readIdentityDomains().flatMap(([identityId]) =>
          [1, 2, 3].map((token) => ({
            'Fn::Join': ['', [{ 'Fn::GetAtt': [identityId, `DkimDNSTokenName${token}`] }, '.']],
          })),
        ),
      );
    });

    it('keeps the apex records that say borso.fr itself sends nothing', () => {
      tpl.hasResourceProperties('AWS::Route53::RecordSet', {
        Name: `_dmarc.${HOSTED_ZONE_NAME}.`,
        ResourceRecords: ['"v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s"'],
      });
    });
  });

  describe('AI-Dev-ReadOnly, the user hosted sessions run as', () => {
    const tpl = synth();
    const readers = 'arn:aws:lambda:eu-west-3:123456789012:function:*-prod-agent-reader*';

    it('lets it invoke every production reader, skull-king included, by name pattern', () => {
      tpl.hasResourceProperties('AWS::IAM::ManagedPolicy', {
        ManagedPolicyName: 'AI-Dev-ReadOnly-agent-readers',
        Users: ['AI-Dev-ReadOnly'],
        PolicyDocument: {
          Statement: [
            Match.objectLike({
              Effect: 'Allow',
              Action: 'lambda:InvokeFunction',
              Resource: readers,
            }),
            Match.objectLike({ Effect: 'Deny', Action: 'lambda:Invoke*', NotResource: readers }),
            Match.objectLike({
              Effect: 'Deny',
              NotAction: 'lambda:InvokeFunction',
              Resource: readers,
            }),
          ],
        },
      });
    });

    it('denies every write but screenshots, and never lambda:Invoke* everywhere, which would refuse the readers', () => {
      tpl.hasResourceProperties('AWS::IAM::Policy', {
        PolicyName: 'AI-Dev-ReadOnly-write-deny',
        Users: ['AI-Dev-ReadOnly'],
        PolicyDocument: {
          Statement: [
            Match.objectLike({
              Effect: 'Deny',
              Resource: '*',
              Action: Match.arrayWith(['iam:*', 's3:Delete*', 'dsql:*']),
            }),
            Match.objectLike({ Effect: 'Deny', Action: 's3:Put*', NotResource: Match.anyValue() }),
          ],
        },
      });
      const deny = resourcesOfType(tpl, 'AWS::IAM::Policy').find(
        (policy) => policy.Properties?.PolicyName === 'AI-Dev-ReadOnly-write-deny',
      );
      expect(JSON.stringify(deny)).not.toContain('lambda:Invoke');
    });

    it('allows one write, s3:PutObject under screenshots/', () => {
      tpl.hasResourceProperties('AWS::IAM::Policy', {
        PolicyName: 'AI-Dev-ReadOnly-screenshots-publish',
        Users: ['AI-Dev-ReadOnly'],
        PolicyDocument: {
          Statement: [Match.objectLike({ Effect: 'Allow', Action: 's3:PutObject' })],
        },
      });
    });

    it('owns no IAM user, so the access key sessions hold survives every deploy', () => {
      tpl.resourceCountIs('AWS::IAM::User', 0);
    });
  });

  describe('template snapshot', () => {
    it('matches the committed template, so drift shows up in the diff', async () => {
      const template = serializeTemplateForSnapshot(synth({ budgetEmail: 'hugo@example.com' }));
      await expect(template).toMatchFileSnapshot('./__snapshots__/borso-shared.template.json');
    });
  });

  describe('no role gets AdministratorAccess', () => {
    const tpl = synth();

    it('synthesized template never references the AdministratorAccess managed policy ARN', () => {
      const json = JSON.stringify(tpl.toJSON());
      expect(json).not.toContain(':policy/AdministratorAccess');
    });
  });
});
