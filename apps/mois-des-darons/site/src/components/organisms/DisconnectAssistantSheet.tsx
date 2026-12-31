/** @Feature assistants */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { useTranslation } from 'react-i18next';
import type { useDisconnectAssistant } from '../../lib/queries/assistant-grants.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Sheet } from '../molecules/Sheet';

interface DisconnectAssistantSheetProps {
  readonly grantId: string;
  readonly clientName: string;
  readonly disconnect: ReturnType<typeof useDisconnectAssistant>;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function DisconnectAssistantSheet({
  grantId,
  clientName,
  disconnect,
  onClose,
}: DisconnectAssistantSheetProps) {
  const { t } = useTranslation();
  const isLeaving = useIsSending(disconnect.sends, grantId);
  return (
    <Sheet
      title={t('assistant.confirm-title', { name: clientName })}
      titleLines="two"
      onClose={onClose}
    >
      <FailureNote failure={disconnect.error} />
      <Button
        size="lg"
        disabled={isLeaving}
        onClick={() => {
          disconnect.mutate(grantId);
        }}
      >
        {t('assistant.confirm')}
      </Button>
    </Sheet>
  );
}
