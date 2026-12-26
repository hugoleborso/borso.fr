/** @Feature setlists */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '../atoms/BrandLogo';
import { Button } from '../atoms/Button';
import { composeClassName } from '../atoms/class-name.utils';
import { RecordName } from '../atoms/RecordName';
import { Sheet } from '../molecules/Sheet';

export interface SongsOffSpotifySheetProps {
  readonly songs: readonly { readonly id: string; readonly title: string }[];
  readonly isHiddenOnLowPhone?: boolean;
}

// @FollowsBlueprint organism-presentational
export function SongsOffSpotifySheet({
  songs,
  isHiddenOnLowPhone = false,
}: SongsOffSpotifySheetProps): JSX.Element | null {
  const { t } = useTranslation();
  const [isListOpen, setIsListOpen] = useState(false);
  if (songs.length === 0) return null;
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
          isHiddenOnLowPhone && 'low-phone:hidden',
        )}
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
              {heading}
            </span>
          }
          label={heading}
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
