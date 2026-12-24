/** @Feature transitions */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../molecules/ListRow';
import { ReadableText } from '../molecules/ReadableText';
import { describeTransitionNote, type TransitionView } from './transition-view.core';

export interface TransitionStripProps {
  readonly view: TransitionView | null;
  readonly note: string | null;
  readonly onOpenNote: () => void;
}

// @FollowsBlueprint organism-presentational
export function TransitionStrip({ view, note, onOpenNote }: TransitionStripProps): JSX.Element {
  const { t } = useTranslation();
  const line = describeTransitionNote(note);
  const isRisky = view?.kind === 'risky';
  return (
    <div
      data-transition-line
      data-transition-risky={isRisky ? true : undefined}
      className="relative isolate flex items-center gap-1 px-2 text-meta"
    >
      <ListRow
        onClick={onOpenNote}
        aria-label={t(line.labelKey)}
        isChevronShown={false}
        isCoveringItsRow
        className={composeClassName(
          'w-auto gap-2',
          line.text === null ? 'min-w-0 flex-1' : 'min-w-7 shrink-0',
        )}
      >
        <Icon
          name={isRisky ? 'warn' : line.icon}
          className={composeClassName('shrink-0', isRisky ? 'text-warn' : 'text-ink-faint')}
        />
        {isRisky ? (
          <span className="shrink-0 text-label font-semibold tracking-wider text-warn uppercase">
            {t('setlist.transitionRisky')}
          </span>
        ) : null}
        {line.text === null ? <span className="text-ink-faint">{t(line.labelKey)}</span> : null}
      </ListRow>
      {line.text === null ? null : (
        <ReadableText
          name={t('setlist.transitionCommentTitle')}
          text={line.text}
          className="flex-1 font-display text-pencil italic"
        />
      )}
    </div>
  );
}
