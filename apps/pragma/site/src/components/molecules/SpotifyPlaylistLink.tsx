/** @Feature setlists */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { buildSpotifyPlaylistAddress } from '../../lib/listen-links.utils';
import { BrandLogo } from '../atoms/BrandLogo';
import { iconButtonVariants } from '../atoms/button.variants';
import { NEW_TAB_ATTRIBUTES } from '../atoms/new-tab.utils';

export interface SpotifyPlaylistLinkProps {
  readonly playlistId: string;
}

const LOGO_PIXELS = 20;

// @FollowsBlueprint molecule-presentational
export function SpotifyPlaylistLink({ playlistId }: SpotifyPlaylistLinkProps): JSX.Element {
  const { t } = useTranslation();
  const label = t('setlist.spotify.playlist');
  return (
    <a
      href={buildSpotifyPlaylistAddress(playlistId)}
      {...NEW_TAB_ATTRIBUTES}
      aria-label={label}
      title={label}
      className={iconButtonVariants()}
    >
      <BrandLogo brand="spotify" size={LOGO_PIXELS} />
    </a>
  );
}
