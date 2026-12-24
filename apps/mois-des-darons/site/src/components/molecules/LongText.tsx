import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsTextCut } from '../../lib/cut-text.hook';
import { Icon } from '../atoms/Icon';
import { Sheet } from './Sheet';

const LINES_CLASS = {
  'two-lines': 'line-clamp-2 leading-normal',
  'by-height': 'line-clamp-2 leading-normal [@media(height>=48rem)]:line-clamp-4 lg:line-clamp-3',
  'beside-a-choice':
    'line-clamp-1 leading-snug [@media(height>=48rem)]:line-clamp-4 lg:line-clamp-3',
} as const;

interface LongTextProps {
  readonly title: string;
  readonly text: string;
  readonly fit: keyof typeof LINES_CLASS;
}

// @FollowsBlueprint molecule-local-state
export function LongText({ title, text, fit }: LongTextProps) {
  const { t } = useTranslation();
  const [firstLines, setFirstLines] = useState<HTMLElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isCut = useIsTextCut(firstLines);
  return (
    <div className="relative w-full shrink-0">
      <p
        ref={setFirstLines}
        className={clsx(
          'wrap-anywhere whitespace-pre-line',
          LINES_CLASS[fit],
          isCut ? 'pr-9' : null,
        )}
      >
        {text}
      </p>
      {isCut ? (
        <button
          type="button"
          aria-label={t('common.read-all')}
          title={t('common.read-all')}
          onClick={() => {
            setIsOpen(true);
          }}
          className="absolute inset-x-0 -top-1.5 -bottom-4 flex items-center justify-end pb-2.5 transition-colors hover:text-brick"
        >
          <Icon name="open" className="size-6" strokeWidth={3} />
        </button>
      ) : null}
      {isOpen ? (
        <Sheet
          isTextViewer
          title={title}
          onClose={() => {
            setIsOpen(false);
          }}
        >
          <p className="text-base leading-normal wrap-anywhere whitespace-pre-line">{text}</p>
        </Sheet>
      ) : null}
    </div>
  );
}
