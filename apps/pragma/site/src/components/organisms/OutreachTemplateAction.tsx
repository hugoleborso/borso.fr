/** @Feature bars */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { followAnswer } from '../../lib/saving-follow-up.setup';
import type { useSaveOutreachTemplate } from '../../lib/queries/outreach.queries';
import { Button } from '../atoms/Button';
import { OutreachTemplateSheet } from './OutreachTemplateSheet';

export interface OutreachTemplateActionProps {
  readonly template: string;
  readonly stored: string | null;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly saving: ReturnType<typeof useSaveOutreachTemplate>;
}

// @FollowsBlueprint organism-presentational
export function OutreachTemplateAction({
  template,
  stored,
  isOpen,
  onOpenChange,
  saving,
}: OutreachTemplateActionProps): JSX.Element {
  const { t } = useTranslation();
  const [message, setMessage] = useState<string | null>(null);
  const open = (): void => {
    setMessage(null);
    onOpenChange(true);
  };
  return (
    <>
      <Button icon="edit" variant="secondary" size="sm" onClick={open}>
        {t('bars.outreachTemplate')}
      </Button>
      {isOpen ? (
        <OutreachTemplateSheet
          template={template}
          stored={stored}
          message={message}
          onClose={() => onOpenChange(false)}
          onSave={(body, bodySeen, onRefused) => {
            setMessage(null);
            followAnswer(saving.mutateAsync({ body, bodySeen }), {
              onKept: () => setMessage(t('common.keptOnPhone')),
              onAnswered: () => setMessage(t('bars.outreachTemplateSaved')),
              onRefused: () => {
                setMessage(null);
                onRefused();
              },
            });
          }}
        />
      ) : null}
    </>
  );
}
