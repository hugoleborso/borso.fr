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
  readonly whole?: ReactNode;
}

const FRAME_CLASS_NAME = {
  none: undefined,
  card: cardVariants({ padding: 'none' }),
  sunk: 'rounded-md bg-sunk',
} as const;

const TEXT_ROOM_CLASS_NAME = {
  none: undefined,
  card: 'mx-5 mt-5 mb-4 with-offer:short:mt-2 with-offer:short:mb-1',
  sunk: 'mx-4 my-3',
} as const;

const READ_ALL_CLASS_NAME = {
  none: 'h-6',
  card: 'h-10 border-t border-line',
  sunk: 'h-10 border-t border-line',
} as const;

function isOnOwnControl(target: EventTarget): boolean {
  return target instanceof Element && target.closest('a, button:not([data-read-all])') !== null;
}

// @FollowsBlueprint molecule-local-state
export function LongText({
  title,
  titleLine,
  frame = 'none',
  children,
  whole,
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
          if (isOnOwnControl(event.target)) return;
          setIsOpen(true);
        }}
      >
        <div
          ref={trackClippedText}
          data-cut-text=""
          className={composeClassName('min-h-0 overflow-clip', TEXT_ROOM_CLASS_NAME[frame])}
        >
          <div>
            {titleLine}
            {children}
          </div>
        </div>
        <button
          type="button"
          data-read-all=""
          data-opens-text=""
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
          title={title === '' ? t('common.read-all') : title}
          isTitleShown={title !== '' && (whole ?? children) !== undefined}
          closeLabel={t('common.close')}
          onClose={() => setIsOpen(false)}
        >
          {whole ?? children ?? titleLine}
        </TextViewer>
      ) : null}
    </>
  );
}
