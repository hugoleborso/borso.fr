/** @Feature transitions */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../molecules/ListRow';
import { ReadableText } from '../molecules/ReadableText';
import type { TransitionView } from './transition-view.core';

export interface TransitionStripProps {
  readonly view: TransitionView;
  readonly note: string;
  readonly onOpenNote: () => void;
}

// @FollowsBlueprint organism-presentational
export function TransitionStrip({ view, note, onOpenNote }: TransitionStripProps): JSX.Element {
  const { t } = useTranslation();
  const hasNote = note.length > 0;
  const isRisky = view.kind === 'risky';
  return (
    <div
      data-transition-line
      data-transition-risky={isRisky ? true : undefined}
      className="relative isolate flex items-center gap-1 px-2 text-meta"
    >
      <ListRow
        onClick={onOpenNote}
        aria-label={hasNote ? t('setlist.editTransitionNote') : t('setlist.noteTransition')}
        isChevronShown={false}
        isCoveringItsRow
        className="w-auto min-w-7 shrink-0 gap-2"
      >
        <Icon
          name={isRisky ? 'warn' : hasNote ? 'edit' : 'plus'}
          className={composeClassName('shrink-0', isRisky ? 'text-warn' : 'text-ink-faint')}
        />
        {isRisky ? (
          <span className="shrink-0 text-label font-semibold tracking-wider text-warn uppercase">
            {t('setlist.transitionRisky')}
          </span>
        ) : null}
        {hasNote ? null : <span className="text-ink-faint">{t('setlist.noteTransition')}</span>}
      </ListRow>
      {hasNote ? (
        <ReadableText
          name={t('setlist.transitionCommentTitle')}
          text={note}
          className="flex-1 font-display text-pencil italic"
        />
      ) : null}
    </div>
  );
}
