/** @Feature assistants */

import { selectParisDay } from '@domain/paris-calendar.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAssistantAddress } from '../../lib/api.client';
import { formatMonthDay } from '../../lib/day-label.utils';
import {
  useAssistantGrants,
  useDisconnectAssistant,
} from '../../lib/queries/assistant-grants.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../atoms/ListRow';
import { CopyField } from '../molecules/CopyField';
import { EmptyState } from '../molecules/EmptyState';
import { Sheet } from '../molecules/Sheet';
import { LoadFailure } from './LoadFailure';

// @FollowsBlueprint organism-mutation-panel
export function AssistantConnections() {
  const { t } = useTranslation();
  const connected = useAssistantGrants();
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const disconnect = useDisconnectAssistant();
  const grants = connected.data?.grants ?? [];
  const leaving = grants.find(({ id }) => id === leavingId);

  return (
    <>
      <div className="px-5 pt-5 pb-4">
        <CopyField label={t('assistant.address')} text={getAssistantAddress()} look="address" />
      </div>
      {connected.isError ? <LoadFailure onRetry={() => void connected.refetch()} /> : null}
      {connected.data?.grants.length === 0 ? (
        <EmptyState icon="assistant" title={t('assistant.empty')} />
      ) : null}
      <ul className="border-t border-line empty:hidden">
        {grants.map((grant) => (
          <ListRow
            key={grant.id}
            leading={<Icon name="assistant" className="size-7 shrink-0 text-brick" />}
            title={<span className="line-clamp-2 wrap-anywhere">{grant.clientName}</span>}
            detail={
              grant.createdAt === null
                ? undefined
                : t('assistant.since', {
                    day: formatMonthDay(selectParisDay(new Date(grant.createdAt))),
                  })
            }
            end={
              <Button
                variant="bare"
                size="icon"
                aria-label={t('assistant.disconnect', { name: grant.clientName })}
                title={t('assistant.disconnect', { name: grant.clientName })}
                onClick={() => {
                  disconnect.reset();
                  setLeavingId(grant.id);
                }}
              >
                <Icon name="disconnect" />
              </Button>
            }
          />
        ))}
      </ul>
      {leaving === undefined ? null : (
        <Sheet
          title={t('assistant.confirm-title', { name: leaving.clientName })}
          titleLines="two"
          onClose={() => {
            setLeavingId(null);
          }}
        >
          <FailureNote failure={disconnect.error} />
          <Button
            size="lg"
            disabled={disconnect.isPendingFor(leaving.id)}
            onClick={() => {
              disconnect.mutate(leaving.id);
            }}
          >
            {t('assistant.confirm')}
          </Button>
        </Sheet>
      )}
    </>
  );
}
