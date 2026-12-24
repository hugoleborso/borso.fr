/** @Feature songs */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { convertChordsAboveLyrics } from '../../routes/catalog/chords-above-lyrics.core';
import { IconButton } from '../atoms/IconButton';
import { TextViewerSheet } from '../molecules/TextViewerSheet';
import { ChordChartViewer } from './ChordChartViewer';

interface SongChordPreviewProps {
  readonly chordText: string;
}

// @FollowsBlueprint organism-presentational
export function SongChordPreview({ chordText }: SongChordPreviewProps): JSX.Element {
  const { t } = useTranslation();
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const isBlank = chordText.trim().length === 0;
  const conversion = convertChordsAboveLyrics(chordText);
  return (
    <>
      <IconButton
        variant="secondary"
        icon="eye"
        label={t('catalog.chartPreview')}
        disabled={isBlank}
        onClick={() => setIsViewerOpen(true)}
      />
      {isViewerOpen ? (
        <TextViewerSheet title={t('catalog.previewTitle')} onClose={() => setIsViewerOpen(false)}>
          {conversion.hasChords ? null : (
            <p className="m-0 pb-3 text-meta text-ink-soft">{t('catalog.chordsNoChords')}</p>
          )}
          <ChordChartViewer source={conversion.chordPro} compact />
        </TextViewerSheet>
      ) : null}
    </>
  );
}
