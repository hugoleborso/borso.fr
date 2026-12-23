/** @Feature bars */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectChangeFailure } from '../../lib/change-failure.setup';
import { forgetFailures } from '../../lib/change-failure.utils';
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

// @FollowsBlueprint organism-query-owning
export function OutreachTemplateAction({
  template,
  isOpen,
  onOpenChange,
  saving,
}: OutreachTemplateActionProps): JSX.Element {
  const { t } = useTranslation();
  const [message, setMessage] = useState<string | null>(null);
  const saveError = selectChangeFailure([saving]);
  const open = (): void => {
    forgetFailures([saving]);
    onOpenChange(true);
  };
  return (
    <>
      <Button icon="edit" variant="secondary" size="sm" onClick={open}>
        {t('bars.outreachTemplate')}
      </Button>
      {isOpen ? (
        <OutreachTemplateSheet
          key={template}
          template={template}
          message={saveError === null ? message : null}
          saveError={saveError}
          onClose={() => onOpenChange(false)}
          onSave={(body) =>
            followSaving(saving.mutateAsync({ body }), {
              onSaved: () => setMessage(t('bars.outreachTemplateSaved')),
              onError: () => undefined,
            })
          }
        />
      ) : null}
    </>
  );
}
