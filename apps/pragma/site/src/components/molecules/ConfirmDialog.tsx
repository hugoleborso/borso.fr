import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import type { IconName } from '../atoms/Icon';
import { Sheet } from './Sheet';

export interface ConfirmDialogProps {
  readonly question: string;
  readonly confirmLabel: string;
  readonly confirmIcon?: IconName;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ConfirmDialog({
  question,
  confirmLabel,
  confirmIcon = 'trash',
  onConfirm,
  onCancel,
}: ConfirmDialogProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <Sheet
      size="confirm"
      role="alertdialog"
      title={confirmLabel}
      label={confirmLabel}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" icon="close" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" icon={confirmIcon} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p title={question} className="m-0 line-clamp-6 text-body text-ink">
        {question}
      </p>
    </Sheet>
  );
}
