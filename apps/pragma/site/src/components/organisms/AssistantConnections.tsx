/** @Feature auth */

import type { ParseKeys } from 'i18next';
import { type JSX, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { hasChangeFailed } from '../../lib/change-set-aside.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock.store';
import {
  type AssistantInstallationId,
  listAssistantInstallations,
} from '../../lib/assistant-install.utils';
import { API_BASE } from '../../lib/api.client';
import { formatDueDate, formatTimeAgo } from '../../lib/formatters.utils';
import { readPageOrigin } from '../../lib/page-location.adapter';
import {
  useAssistantGrants,
  useRevokeAssistantGrant,
} from '../../lib/queries/assistant-grants.queries';
import type { BrandName } from '../atoms/BrandLogo';
import { Card } from '../atoms/Card';
import { AssistantGrantRow } from '../molecules/AssistantGrantRow';
import { InstallCommandBlock } from '../molecules/InstallCommandBlock';

interface InstallationPresentation {
  readonly label: ParseKeys;
  readonly brand: BrandName;
}

const INSTALLATION_PRESENTATION: Readonly<
  Record<AssistantInstallationId, InstallationPresentation>
> = {
  'claude-code': { label: 'account.assistants.claudeCodeLabel', brand: 'claude' },
  vibe: { label: 'account.assistants.vibeLabel', brand: 'mistral' },
  copilot: { label: 'account.assistants.copilotLabel', brand: 'copilot' },
  gemini: { label: 'account.assistants.geminiLabel', brand: 'gemini' },
};

// @FollowsBlueprint organism-query-owning
export function AssistantConnections(): JSX.Element {
  const { t, i18n } = useTranslation();
  const grants = useAssistantGrants();
  const revokeGrant = useRevokeAssistantGrant();
  const nowEpochMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const installations = listAssistantInstallations({
    apiBase: API_BASE,
    pageOrigin: readPageOrigin(),
  });
  const hasRevocationFailed = hasChangeFailed([revokeGrant]);
  const connectedGrants = grants.data ?? [];

  return (
    <Card className="p-4 sm:p-6">
      <h3 className="text-body text-ink m-0 mb-2">{t('account.assistants.title')}</h3>
      <ul className="list-none p-0 m-0 flex flex-col divide-y divide-rule">
        {installations.map((installation) => (
          <InstallCommandBlock
            key={installation.id}
            brand={INSTALLATION_PRESENTATION[installation.id].brand}
            label={t(INSTALLATION_PRESENTATION[installation.id].label)}
            snippet={installation.snippet}
          />
        ))}
      </ul>
      <h4 className="text-meta font-medium text-ink mt-6 mb-1">
        {t('account.assistants.connected')}
      </h4>
      {connectedGrants.length === 0 ? (
        <ReadStatus outcome={selectReadOutcome([grants])}>
          <p className="text-meta text-ink-soft m-0">{t('account.assistants.empty')}</p>
        </ReadStatus>
      ) : (
        <ul className="list-none p-0 m-0 flex flex-col divide-y divide-rule">
          {connectedGrants.map((grant) => (
            <AssistantGrantRow
              key={grant.id}
              clientName={grant.clientName}
              sinceLabel={t('account.assistants.since', {
                date: formatDueDate(grant.createdAt, i18n.language),
              })}
              lastUsedLabel={
                grant.lastUsedAt === null
                  ? t('account.assistants.neverUsed')
                  : t('account.assistants.lastUsed', {
                      timeAgo: formatTimeAgo(grant.lastUsedAt, nowEpochMs, i18n.language),
                    })
              }
              isRevoking={revokeGrant.isPending && revokeGrant.variables.grantId === grant.id}
              onRevoke={() => revokeGrant.mutate({ grantId: grant.id })}
            />
          ))}
        </ul>
      )}
      {hasRevocationFailed ? (
        <p role="alert" className="mt-3 text-meta text-danger">
          {t('account.assistants.revokeFailed')}
        </p>
      ) : null}
    </Card>
  );
}
