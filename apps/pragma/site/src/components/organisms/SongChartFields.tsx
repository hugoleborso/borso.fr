/** @Feature songs */

import { SONG_CHARTS_MAX } from '@domain/input-limits.core';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  canAddChartCard,
  moveChartCard,
  selectShownCardIndex,
  type SongChartCardDraft,
  toSwitchableChartCard,
  withChartCardAdded,
  withChartCardChanged,
  withoutChartCard,
} from '../../routes/catalog/song-chart-cards.core';
import { isChartSwitcherShown } from '../../routes/catalog/opening-chart.core';
import { composeClassName } from '../atoms/class-name.utils';
import { IconButton } from '../atoms/IconButton';
import type { InstrumentToggleOption } from '../molecules/InstrumentToggleGroup';
import { FIELD_LABEL_CLASS } from '../atoms/LabelledField';
import { ChordChartSwitcher } from './ChordChartSwitcher';
import { SongChartCard } from './SongChartCard';

export type SongChartCardsUpdate = (
  current: readonly SongChartCardDraft[],
) => readonly SongChartCardDraft[];

interface SongChartFieldsProps {
  readonly cards: readonly SongChartCardDraft[];
  readonly instruments: readonly InstrumentToggleOption[];
  readonly songId?: string;
  readonly onCardsChange: (update: SongChartCardsUpdate) => void;
  readonly onChordproChange: (cardId: string, text: string) => void;
}

// @FollowsBlueprint organism-presentational
export function SongChartFields(props: SongChartFieldsProps): JSX.Element {
  const { t } = useTranslation();
  const [pickedCardId, setPickedCardId] = useState<string | null>(null);
  const isAddAllowed = canAddChartCard(props.cards.length);
  const isSwitcherShown = isChartSwitcherShown(props.cards.length);
  const shownIndex = selectShownCardIndex(props.cards, pickedCardId);
  const shownCard = props.cards[shownIndex];
  const addCard = (): void => {
    const cardId = crypto.randomUUID();
    props.onCardsChange((current) => withChartCardAdded(current, cardId));
    setPickedCardId(cardId);
  };
  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-2">
        {isSwitcherShown ? (
          <ChordChartSwitcher
            charts={props.cards.map(toSwitchableChartCard)}
            instruments={props.instruments}
            shownIndex={shownIndex}
            onPick={(index) => setPickedCardId(props.cards[index]?.cardId ?? null)}
            className="min-w-0 flex-1"
          />
        ) : (
          <h2 className={composeClassName(FIELD_LABEL_CLASS, 'm-0')}>{t('catalog.chordCharts')}</h2>
        )}
        <IconButton
          variant="secondary"
          icon="plus"
          label={t('catalog.chartAdd')}
          disabled={!isAddAllowed}
          onClick={addCard}
        />
      </div>
      {isAddAllowed ? null : (
        <p className="m-0 text-meta text-ink-soft">
          {t('catalog.chartsMaxReached', { max: SONG_CHARTS_MAX })}
        </p>
      )}
      {shownCard === undefined ? null : (
        <SongChartCard
          key={shownCard.cardId}
          card={shownCard}
          index={shownIndex}
          cardCount={props.cards.length}
          instruments={props.instruments}
          {...(props.songId === undefined ? {} : { songId: props.songId })}
          onChange={(changes) =>
            props.onCardsChange((current) =>
              withChartCardChanged(current, shownCard.cardId, changes),
            )
          }
          onChordproChange={(text) => props.onChordproChange(shownCard.cardId, text)}
          onMove={(offset) => {
            setPickedCardId(shownCard.cardId);
            props.onCardsChange((current) => moveChartCard(current, shownCard.cardId, offset));
          }}
          onRemove={() =>
            props.onCardsChange((current) => withoutChartCard(current, shownCard.cardId))
          }
        />
      )}
    </>
  );
}
