/** @Feature setlist-voting */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { selectSeenShare, selectSongsLeft } from '../../routes/setlists/vote-deck.core';
import { Overline } from '../atoms/Overline';

export interface DeckProgressBarProps {
  readonly deckLength: number;
  readonly cardIndex: number;
}

// @FollowsBlueprint molecule-presentational
export function DeckProgressBar({ deckLength, cardIndex }: DeckProgressBarProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="shrink-0 px-4 sm:px-9">
      <div className="flex items-baseline justify-between gap-3">
        <Overline>{t('voting.songsLeftLabel')}</Overline>
        <span className="font-sans font-semibold tabular-nums text-ink low-phone-with-strip:leading-tight">
          {selectSongsLeft(deckLength, cardIndex)} / {deckLength}
        </span>
      </div>
      <div className="mt-1 low-phone-with-strip:mt-0.5 h-1.5 w-full rounded-full bg-rule overflow-hidden">
        <div
          className="h-full bg-ink-soft"
          style={{ width: `${String(selectSeenShare(deckLength, cardIndex))}%` }}
        />
      </div>
    </div>
  );
}
