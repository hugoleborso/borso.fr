/** @Feature sketches */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { AlbumCover } from '../atoms/AlbumCover';
import { Button } from '../atoms/Button';
import { HintText } from '../atoms/HintText';
import { ScrollList } from '../atoms/ScrollList';
import { SongActionRow } from '../molecules/PickableSongRow';
import { Sheet } from '../molecules/Sheet';
import type { InspirationCardView } from '../../routes/inspirations/inspirations-page.core';

export interface InspirationPickerSheetProps {
  readonly inspirations: readonly InspirationCardView[];
  readonly onPick: (inspirationId: string) => void;
  readonly onCreate: () => void;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-presentational
export function InspirationPickerSheet({
  inspirations,
  onPick,
  onCreate,
  onClose,
}: InspirationPickerSheetProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <Sheet
      title={t('sketch.addClipTitle')}
      label={t('sketch.addClipTitle')}
      onClose={onClose}
      subheader={
        <Button icon="plus" variant="secondary" size="md" className="self-start" onClick={onCreate}>
          {t('inspirations.new')}
        </Button>
      }
    >
      {inspirations.length > 0 ? null : (
        <HintText tone="muted">{t('sketch.emptyLibrary')}</HintText>
      )}
      <ScrollList className="flex flex-col" label={t('inspirations.title')}>
        {inspirations.map((inspiration) => (
          <li key={inspiration.id}>
            <SongActionRow
              title={inspiration.title}
              detail={inspiration.detailLabel}
              leading={
                <AlbumCover title={inspiration.title} deezerAlbumId={inspiration.deezerAlbumId} />
              }
              isDisabled={false}
              onSelect={() => onPick(inspiration.id)}
            />
          </li>
        ))}
      </ScrollList>
    </Sheet>
  );
}
