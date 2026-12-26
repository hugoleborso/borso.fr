/** @Feature band */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useSpotifyConnection,
  useStartSpotifyAuthorization,
} from '../../lib/queries/spotify.queries';
import { BrandLogo } from '../atoms/BrandLogo';
import { composeClassName } from '../atoms/class-name.utils';
import { ListRow } from '../molecules/ListRow';
import { projectBandSpotifyRow } from './band-spotify-row.core';

export interface BandSpotifyRowProps {
  readonly className: string;
}

const DETAIL_CLASS = 'min-w-0 flex-1 truncate text-right text-meta text-ink-soft';

// @FollowsBlueprint organism-query-owning
export function BandSpotifyRow({ className }: BandSpotifyRowProps): JSX.Element {
  const { t } = useTranslation();
  const connection = useSpotifyConnection();
  const startAuthorization = useStartSpotifyAuthorization();
  const row = projectBandSpotifyRow(connection.data);
  const detail = row.stateKey === null ? row.accountName : t(row.stateKey);
  const content = (
    <>
      <BrandLogo brand="spotify" />
      {t('band.spotify.title')}
      <span className={DETAIL_CLASS} title={detail ?? undefined}>
        {detail}
      </span>
    </>
  );

  if (row.actionKey === null) {
    return (
      <div className={composeClassName(className, 'text-ink-faint hover:bg-transparent')}>
        {content}
      </div>
    );
  }
  return (
    <ListRow
      className={className}
      disabled={startAuthorization.isPending}
      onClick={() => startAuthorization.mutate()}
      trailing={<span className="text-meta text-accent">{t(row.actionKey)}</span>}
    >
      {content}
    </ListRow>
  );
}
