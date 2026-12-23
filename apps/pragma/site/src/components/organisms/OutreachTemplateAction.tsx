/** @Feature bars */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { followSaving } from '../../lib/outbox-saving.setup';
import type { useSaveOutreachTemplate } from '../../lib/queries/outreach.queries';
import { Button } from '../atoms/Button';
import { OutreachTemplateSheet } from './OutreachTemplateSheet';

export interface OutreachTemplateActionProps {
  readonly template: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly saving: ReturnType<typeof useSaveOutreachTemplate>;
}

// @FollowsBlueprint organism-presentational
export function OutreachTemplateAction({
  template,
  isOpen,
  onOpenChange,
  saving,
}: OutreachTemplateActionProps): JSX.Element {
  const { t } = useTranslation();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <>
      <Button icon="edit" variant="secondary" size="sm" onClick={() => onOpenChange(true)}>
        {t('bars.outreachTemplate')}
      </Button>
      {isOpen ? (
        <OutreachTemplateSheet
          key={template}
          template={template}
          message={message}
          onClose={() => onOpenChange(false)}
          onSave={(body) => {
            setMessage(null);
            followSaving(saving.mutateAsync({ body }), {
              onSaved: () => setMessage(t('bars.outreachTemplateSaved')),
              onError: () => undefined,
            });
          }}
        />
      ) : null}
    </>
  );
}
