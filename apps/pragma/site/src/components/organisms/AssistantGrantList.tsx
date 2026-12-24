/** @Feature auth */

import { type JSX, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock.store';
import { formatDueDate, formatTimeAgo } from '../../lib/formatters.utils';
import {
  useAssistantGrants,
  useRevokeAssistantGrant,
} from '../../lib/queries/assistant-grants.queries';
import { Card } from '../atoms/Card';
import { ScrollList } from '../atoms/ScrollList';
import { AssistantGrantRow } from '../molecules/AssistantGrantRow';

// @FollowsBlueprint organism-query-owning
export function AssistantGrantList(): JSX.Element {
  const { t, i18n } = useTranslation();
  const grants = useAssistantGrants();
  const revokeGrant = useRevokeAssistantGrant();
  const nowEpochMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const connectedGrants = grants.data ?? [];

  return (
    <Card className="px-4 py-2 sm:px-6">
      {connectedGrants.length === 0 ? (
        <p className="text-meta text-ink-soft m-0">{t('account.assistants.empty')}</p>
      ) : (
        <ScrollList
          isMovedByPage
          label={t('account.assistants.connected')}
          className="flex flex-col divide-y divide-rule"
        >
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
        </ScrollList>
      )}
      {revokeGrant.isError ? (
        <p role="alert" className="mt-3 text-meta text-danger">
          {t('account.assistants.revokeFailed')}
        </p>
      ) : null}
    </Card>
  );
}
