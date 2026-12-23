/** @Feature bars */

import type { JSX, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Sheet } from './Sheet';

export interface BarPlaceSheetProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly onTypeName: () => void;
  readonly onClose: () => void;
}

// @FollowsBlueprint molecule-dialog-form
export function BarPlaceSheet({
  title,
  children,
  onTypeName,
  onClose,
}: BarPlaceSheetProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <Sheet
      title={title}
      label={title}
      onClose={onClose}
      footer={
        <Button icon="edit" variant="secondary" onClick={onTypeName}>
          {t('bars.typeName')}
        </Button>
      }
    >
      {children}
    </Sheet>
  );
}
