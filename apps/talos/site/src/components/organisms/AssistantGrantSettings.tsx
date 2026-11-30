import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../atoms/Card';
import { SectionTitle } from '../atoms/SectionTitle';
import { AssistantGrantRow } from '../molecules/AssistantGrantRow';
import { QueryState } from '../molecules/QueryState';
import { DISPLAY_LOCALE, formatDayWithYear } from '../../lib/calendar-day.utils';
import {
  type ListedAssistantGrant,
  useAssistantGrants,
  useRevokeAssistantGrant,
} from '../../lib/queries/assistant-grants.queries';
import { selectAssistantGrantSection } from './assistant-grant-settings.core';
import { toLocalIsoDay } from './passkey-settings.core';

function formatInstant(instant: string): string {
  return formatDayWithYear(toLocalIsoDay(instant), DISPLAY_LOCALE);
}

function Hidden(): null {
  return null;
}

function Failed({ onRetry }: { readonly onRetry: () => void }): JSX.Element {
  const { t } = useTranslation();
  return (
    <Card>
      <SectionTitle>{t('settings.assistants.title')}</SectionTitle>
      <QueryState isPending={false} onRetry={onRetry} />
    </Card>
  );
}

function Listed({ grants }: { readonly grants: readonly ListedAssistantGrant[] }): JSX.Element {
  const { t } = useTranslation();
  const revoke = useRevokeAssistantGrant();
  const [confirmingGrantId, setConfirmingGrantId] = useState<string | null>(null);
  return (
    <Card>
      <SectionTitle>{t('settings.assistants.title')}</SectionTitle>
      <ul className="m-0 p-0 list-none">
        {grants.map((grant) => {
          const clientName = grant.clientName ?? t('settings.assistants.unknown-client');
          return (
            <AssistantGrantRow
              key={grant.id}
              clientName={clientName}
              labels={{
                createdOn: t('settings.assistants.created-on', {
                  date: formatInstant(grant.createdAt),
                }),
                lastUse:
                  grant.lastUsedAt === null
                    ? t('settings.assistants.never-used')
                    : t('settings.assistants.last-used', { date: formatInstant(grant.lastUsedAt) }),
                revoke: t('settings.assistants.revoke'),
                revokeLabel: t('settings.assistants.revoke-label', { clientName }),
                confirm: t('settings.assistants.confirm'),
                cancel: t('common.cancel'),
              }}
              isConfirming={confirmingGrantId === grant.id}
              onAskRevoke={() => setConfirmingGrantId(grant.id)}
              onCancel={() => setConfirmingGrantId(null)}
              onConfirm={() => {
                setConfirmingGrantId(null);
                revoke.mutate(grant.id);
              }}
            />
          );
        })}
      </ul>
    </Card>
  );
}

// @FollowsBlueprint organism-mutation-panel
export function AssistantGrantSettings(): JSX.Element | null {
  const grants = useAssistantGrants();
  const listedGrants = grants.data?.items ?? [];
  const section = selectAssistantGrantSection({
    isPending: grants.isPending,
    isError: grants.isError,
    count: listedGrants.length,
  });
  const views = {
    hidden: <Hidden />,
    failed: <Failed onRetry={() => void grants.refetch()} />,
    listed: <Listed grants={listedGrants} />,
  } as const;
  return views[section];
}
