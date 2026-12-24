import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { composeClassName } from '../atoms/class-name.utils';
import { useIsContentCut } from './cut-content.hook';
import { isCutBelow } from './cut-content.utils';
import { TextViewerSheet } from './TextViewerSheet';

export type ReadableTextFit = 'two-lines' | 'one-line-when-short' | 'room-left';

export interface ReadableTextProps {
  readonly name: string;
  readonly text: string;
  readonly fit?: ReadableTextFit;
  readonly className?: string;
}

const LINES_CLASS_BY_FIT = {
  'two-lines': 'line-clamp-2',
  'one-line-when-short': 'line-clamp-2 [@media(height<48rem)]:line-clamp-1',
  'room-left': 'min-h-0 overflow-hidden',
} as const satisfies Readonly<Record<ReadableTextFit, string>>;
const OPENER_CLASS =
  'absolute inset-x-0 -inset-y-1 z-10 h-auto min-h-0 items-end justify-end rounded-sm px-0 py-1 ' +
  'text-ink-soft active:scale-100';
const FADE_CLASS = 'bg-linear-to-t from-raised from-20% to-transparent to-45% hover:bg-transparent';

// @FollowsBlueprint molecule-local-state
export function ReadableText({
  name,
  text,
  fit = 'two-lines',
  className,
}: ReadableTextProps): JSX.Element {
  const { t } = useTranslation();
  const [shownLines, setShownLines] = useState<HTMLElement | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const isCut = useIsContentCut(shownLines, isCutBelow);
  return (
    <div className={composeClassName('relative flex min-w-0 flex-col', className)}>
      <p
        ref={setShownLines}
        className={composeClassName(
          'm-0 whitespace-pre-line wrap-anywhere',
          LINES_CLASS_BY_FIT[fit],
          isCut && fit !== 'room-left' && 'pr-6',
        )}
      >
        {text}
      </p>
      {isCut ? (
        <Button
          data-opens-text
          variant="quiet"
          size="md"
          icon="eye"
          aria-label={t('common.readAll', { name })}
          title={t('common.readAll', { name })}
          className={composeClassName(OPENER_CLASS, fit === 'room-left' && FADE_CLASS)}
          onClick={() => setIsViewerOpen(true)}
        />
      ) : null}
      {isViewerOpen ? (
        <TextViewerSheet title={name} onClose={() => setIsViewerOpen(false)}>
          <p className="m-0 text-body whitespace-pre-line wrap-anywhere">{text}</p>
        </TextViewerSheet>
      ) : null}
    </div>
  );
}
