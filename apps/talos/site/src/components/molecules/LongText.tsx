import { type JSX, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cardVariants } from '../atoms/card.variants';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { TextViewer } from '../atoms/TextViewer';
import { CLIPPED_ATTRIBUTE, trackClippedText } from '../../lib/clipped-text.adapter';

export interface LongTextProps {
  readonly title: string;
  readonly titleLine?: ReactNode;
  readonly frame?: 'none' | 'card' | 'sunk';
  readonly children?: ReactNode;
}

const FRAME_CLASS_NAME = {
  none: undefined,
  card: cardVariants({ padding: 'none' }),
  sunk: 'rounded-md bg-sunk',
} as const;

const TEXT_BOX_CLASS_NAME = {
  none: undefined,
  card: 'px-5 pt-5 pb-4',
  sunk: 'px-4 py-3',
} as const;

const READ_ALL_CLASS_NAME = {
  none: 'h-6',
  card: 'h-10 border-t border-line',
  sunk: 'h-10 border-t border-line',
} as const;

function isOnLink(target: EventTarget): boolean {
  return target instanceof Element && target.closest('a') !== null;
}

// @FollowsBlueprint molecule-local-state
export function LongText({
  title,
  titleLine,
  frame = 'none',
  children,
}: LongTextProps): JSX.Element {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the button inside does the same for a keyboard and a screen reader. */}
      <div
        data-long-text=""
        className={composeClassName(
          'group flex flex-col min-h-0 overflow-clip has-data-clipped:cursor-pointer',
          FRAME_CLASS_NAME[frame],
        )}
        onClick={(event) => {
          if (event.currentTarget.querySelector(`[${CLIPPED_ATTRIBUTE}]`) === null) return;
          if (isOnLink(event.target)) return;
          setIsOpen(true);
        }}
      >
        <div className={composeClassName('flex flex-col min-h-0', TEXT_BOX_CLASS_NAME[frame])}>
          <div ref={trackClippedText} data-cut-text="" className="min-h-0 overflow-clip">
            <div>
              {titleLine}
              {children}
            </div>
          </div>
        </div>
        <button
          type="button"
          data-read-all=""
          aria-label={t('common.read-all')}
          className={composeClassName(
            'hidden group-has-data-clipped:flex items-center justify-center shrink-0 w-full bg-transparent text-ink-soft -outline-offset-2 cursor-pointer',
            READ_ALL_CLASS_NAME[frame],
          )}
        >
          <Icon name="chevron" size={20} className="rotate-90" />
        </button>
      </div>
      {isOpen ? (
        <TextViewer
          title={title}
          isTitleShown={children !== undefined}
          closeLabel={t('common.close')}
          onClose={() => setIsOpen(false)}
        >
          {children ?? titleLine}
        </TextViewer>
      ) : null}
    </>
  );
}
