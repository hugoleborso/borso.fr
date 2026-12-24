import { type JSX, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { composeClassName } from '../atoms/class-name.utils';
import { TextViewerSheet } from './TextViewerSheet';

export interface TextPreviewProps {
  readonly name: string;
  readonly firstLines: ReactNode;
  readonly wholeText: ReactNode;
  readonly className?: string;
}

const COVER_CLASS =
  'absolute inset-0 w-full items-end justify-end rounded-none px-3 pb-3 active:scale-100 ' +
  'bg-linear-to-t from-leaf from-5% to-transparent to-25% hover:bg-transparent';

// @FollowsBlueprint molecule-local-state
export function TextPreview({
  name,
  firstLines,
  wholeText,
  className,
}: TextPreviewProps): JSX.Element {
  const { t } = useTranslation();
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const label = t('common.readAll', { name });
  return (
    <div className={composeClassName('relative overflow-hidden bg-leaf', className)}>
      {firstLines}
      <Button
        data-opens-text
        variant="quiet"
        icon="eye"
        aria-label={label}
        title={label}
        className={COVER_CLASS}
        onClick={() => setIsViewerOpen(true)}
      />
      {isViewerOpen ? (
        <TextViewerSheet title={name} onClose={() => setIsViewerOpen(false)}>
          {wholeText}
        </TextViewerSheet>
      ) : null}
    </div>
  );
}
