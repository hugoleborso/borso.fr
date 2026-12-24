/** @Feature songs */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import type { SongListenProvider } from '../../lib/listen-links.utils';
import { SONG_LINK_PROVIDER_LABEL_KEY } from '../../routes/catalog/song-links.core';
import { ExternalLink } from '../atoms/ExternalLink';
import { IconButton } from '../atoms/IconButton';

export interface SongExternalLinkValue {
  readonly url: string;
  readonly provider: SongListenProvider;
  readonly comment: string;
}

interface SongExternalLinksProps {
  readonly links: readonly SongExternalLinkValue[];
  readonly onRemove: (index: number) => void;
}

// @FollowsBlueprint organism-presentational
export function SongExternalLinks({ links, onRemove }: SongExternalLinksProps): JSX.Element | null {
  const { t } = useTranslation();
  if (links.length === 0) return null;
  return (
    <ul
      // eslint-disable-next-line borso/no-vertical-scroll-container -- the links, the one list of a section whose page does not scroll
      className="m-0 mt-2 flex min-h-0 list-none flex-col overflow-y-auto overscroll-contain p-0"
    >
      {links.map((link, index) => (
        <li key={link.url} className="flex min-h-11 items-center gap-2 text-meta">
          <span className="shrink-0 font-medium text-ink">
            {t(SONG_LINK_PROVIDER_LABEL_KEY[link.provider])}
          </span>
          <ExternalLink
            address={link.url}
            className="flex min-h-11 min-w-0 flex-1 items-center break-all text-accent hover:underline"
          />
          <IconButton
            icon="trash"
            variant="danger"
            label={t('common.delete')}
            onClick={() => onRemove(index)}
          />
        </li>
      ))}
    </ul>
  );
}
