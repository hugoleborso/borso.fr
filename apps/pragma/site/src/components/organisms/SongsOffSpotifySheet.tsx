/** @Feature setlists */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '../atoms/BrandLogo';
import { Button } from '../atoms/Button';
import { RecordName } from '../atoms/RecordName';
import { Sheet } from '../molecules/Sheet';

export interface SongsOffSpotifySheetProps {
  readonly songs: readonly { readonly id: string; readonly title: string }[];
}

// @FollowsBlueprint organism-presentational
export function SongsOffSpotifySheet({ songs }: SongsOffSpotifySheetProps): JSX.Element | null {
  const { t } = useTranslation();
  const [isListOpen, setIsListOpen] = useState(false);
  if (songs.length === 0) return null;
  const title = t('setlist.spotify.leftOutTitle');
  return (
    <>
      <Button
        variant="quiet"
        size="sm"
        icon="chevR"
        iconPosition="end"
        className="-ml-3 flex gap-1 text-ink-soft"
        onClick={() => setIsListOpen(true)}
      >
        <BrandLogo brand="spotify" size={14} />
        {t('setlist.spotify.leftOut', { count: songs.length })}
      </Button>
      {isListOpen ? (
        <Sheet
          title={
            <span className="flex items-center gap-2">
              <BrandLogo brand="spotify" />
              {title}
            </span>
          }
          label={title}
          onClose={() => setIsListOpen(false)}
        >
          <ul className="m-0 flex list-none flex-col p-0">
            {songs.map((song) => (
              <li key={song.id} className="border-b border-rule py-3 text-body">
                <RecordName name={song.title} />
              </li>
            ))}
          </ul>
        </Sheet>
      ) : null}
    </>
  );
}
