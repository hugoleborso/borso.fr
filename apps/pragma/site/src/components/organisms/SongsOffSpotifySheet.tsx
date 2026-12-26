/** @Feature setlists */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OffSpotifyTrack } from '@domain/spotify-playlist.core';
import { BrandLogo } from '../atoms/BrandLogo';
import { Button } from '../atoms/Button';
import { composeClassName } from '../atoms/class-name.utils';
import { RecordName } from '../atoms/RecordName';
import { Sheet } from '../molecules/Sheet';

export interface SongsOffSpotifySheetProps {
  readonly tracks: readonly OffSpotifyTrack[];
  readonly isHiddenOnPhone?: boolean;
}

// @FollowsBlueprint organism-presentational
export function SongsOffSpotifySheet({
  tracks,
  isHiddenOnPhone = false,
}: SongsOffSpotifySheetProps): JSX.Element | null {
  const { t } = useTranslation();
  const [isListOpen, setIsListOpen] = useState(false);
  if (tracks.length === 0) return null;
  const heading = t('setlist.spotify.leftOutTitle');
  return (
    <>
      <Button
        variant="quiet"
        size="sm"
        icon="chevR"
        iconPosition="end"
        className={composeClassName(
          '-ml-3 flex gap-1 text-ink-soft cramped-room:max-w-none cramped-room:whitespace-nowrap',
          isHiddenOnPhone && 'max-sm:hidden',
        )}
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
              {heading}
            </span>
          }
          label={heading}
          onClose={() => setIsListOpen(false)}
        >
          <ul className="m-0 flex list-none flex-col p-0">
            {tracks.map((track) => (
              <li key={track.key} className="border-b border-rule py-3 text-body">
                {track.trackTitle === null ? (
                  <RecordName name={track.songTitle} />
                ) : (
                  <>
                    <RecordName name={track.trackTitle} />
                    <RecordName name={track.songTitle} className="text-meta text-ink-soft" />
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
