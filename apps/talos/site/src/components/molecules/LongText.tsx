import { type JSX, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cardVariants } from '../atoms/card.variants';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { TextViewer } from '../atoms/TextViewer';
import { CLIPPED_ATTRIBUTE, trackClippedText } from '../../lib/clipped-text.adapter';

export interface LongTextProps {
  readonly title: string;
  readonly isCard?: boolean;
  readonly children: ReactNode;
}

function isOnLink(target: EventTarget): boolean {
  return target instanceof Element && target.closest('a') !== null;
}

// @FollowsBlueprint molecule-local-state
export function LongText({ title, isCard = false, children }: LongTextProps): JSX.Element {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the button inside does the same for a keyboard and a screen reader. */}
      <div
        ref={trackClippedText}
        data-long-text=""
        className={composeClassName(
          'group relative min-h-0 overflow-hidden data-clipped:cursor-pointer',
          isCard ? cardVariants({ padding: 'lg' }) : undefined,
        )}
        onClick={(event) => {
          if (!event.currentTarget.hasAttribute(CLIPPED_ATTRIBUTE)) return;
          if (isOnLink(event.target)) return;
          setIsOpen(true);
        }}
      >
        <div>{children}</div>
        <button
          type="button"
          aria-label={t('common.read-all')}
          className="absolute inset-x-0 bottom-0 hidden group-data-clipped:flex items-end justify-center h-14 pb-1 border-0 bg-linear-to-t from-surface from-40% to-transparent text-ink-muted cursor-pointer"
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
