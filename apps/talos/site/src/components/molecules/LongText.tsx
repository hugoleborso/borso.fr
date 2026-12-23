import { type JSX, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cardVariants } from '../atoms/card.variants';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { TextViewer } from '../atoms/TextViewer';
import { CLIPPED_ATTRIBUTE, trackClippedText } from '../../lib/clipped-text.adapter';

export interface LongTextProps {
  readonly title: string;
  readonly frame?: 'none' | 'card' | 'sunk';
  readonly children: ReactNode;
}

const FRAME_CLASS_NAME = {
  none: undefined,
  card: cardVariants({ padding: 'lg' }),
  sunk: 'p-3 rounded-sm bg-sunk',
} as const;

function isOnLink(target: EventTarget): boolean {
  return target instanceof Element && target.closest('a') !== null;
}

// @FollowsBlueprint molecule-local-state
export function LongText({ title, frame = 'none', children }: LongTextProps): JSX.Element {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the button inside does the same for a keyboard and a screen reader. */}
      <div
        data-long-text=""
        className={composeClassName(
          'group relative flex flex-col min-h-0 has-data-clipped:cursor-pointer',
          FRAME_CLASS_NAME[frame],
        )}
        onClick={(event) => {
          if (event.currentTarget.querySelector(`[${CLIPPED_ATTRIBUTE}]`) === null) return;
          if (isOnLink(event.target)) return;
          setIsOpen(true);
        }}
      >
        <div
          ref={trackClippedText}
          className="min-h-0 overflow-hidden data-clipped:mask-b-from-[calc(100%-3rem)] data-clipped:mask-b-to-[calc(100%-1rem)]"
        >
          <div>{children}</div>
        </div>
        <button
          type="button"
          aria-label={t('common.read-all')}
          className="absolute inset-x-0 bottom-0 hidden group-has-data-clipped:flex items-end justify-center h-14 pb-1 border-0 bg-transparent text-ink-muted cursor-pointer"
        >
          <Icon name="chevron" size={20} className="rotate-90" />
        </button>
      </div>
      {isOpen ? (
        <TextViewer title={title} closeLabel={t('common.close')} onClose={() => setIsOpen(false)}>
          {children}
        </TextViewer>
      ) : null}
    </>
  );
}
