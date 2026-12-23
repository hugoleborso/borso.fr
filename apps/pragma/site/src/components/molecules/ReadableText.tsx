import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { composeClassName } from '../atoms/class-name.utils';
import { IconButton } from '../atoms/IconButton';
import { useIsContentCut } from './cut-content.hook';
import { isCutBelow } from './cut-content.utils';
import { TextViewerSheet } from './TextViewerSheet';

export interface ReadableTextProps {
  readonly name: string;
  readonly text: string;
  readonly className?: string;
}

// @FollowsBlueprint molecule-local-state
export function ReadableText({ name, text, className }: ReadableTextProps): JSX.Element {
  const { t } = useTranslation();
  const [shownLines, setShownLines] = useState<HTMLElement | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const isCut = useIsContentCut(shownLines, isCutBelow);
  return (
    <div className={composeClassName('flex items-start gap-1', className)}>
      <p ref={setShownLines} className="m-0 line-clamp-2 min-w-0 flex-1 wrap-anywhere">
        {text}
      </p>
      {isCut ? (
        <IconButton
          data-opens-text
          icon="eye"
          label={t('common.readAll', { name })}
          onClick={() => setIsViewerOpen(true)}
        />
      ) : null}
      {isViewerOpen ? (
        <TextViewerSheet name={name} onClose={() => setIsViewerOpen(false)}>
          <p className="m-0 text-body whitespace-pre-line wrap-anywhere">{text}</p>
        </TextViewerSheet>
      ) : null}
    </div>
  );
}
