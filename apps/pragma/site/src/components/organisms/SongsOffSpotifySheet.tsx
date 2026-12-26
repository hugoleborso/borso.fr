/** @Feature setlists */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OffSpotifyTrack } from '@domain/spotify-playlist.core';
import { BrandLogo } from '../atoms/BrandLogo';
import { Button } from '../atoms/Button';
import { Sheet } from '../molecules/Sheet';

export interface SongsOffSpotifySheetProps {
  readonly tracks: readonly OffSpotifyTrack[];
}

// @FollowsBlueprint organism-presentational
export function SongsOffSpotifySheet({ tracks }: SongsOffSpotifySheetProps): JSX.Element | null {
  const { t } = useTranslation();
  const [isListOpen, setIsListOpen] = useState(false);
  if (tracks.length === 0) return null;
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
        {t('setlist.spotify.leftOut', { count: tracks.length })}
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
            {tracks.map((track) => (
              <li
                key={track.key}
                className="flex flex-col border-b border-rule py-3 text-body break-words"
              >
                {track.trackTitle === null ? (
                  track.songTitle
                ) : (
                  <>
                    <span>{track.trackTitle}</span>
                    <span className="text-meta text-ink-soft">{track.songTitle}</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </Sheet>
      ) : null}
    </>
  );
}
