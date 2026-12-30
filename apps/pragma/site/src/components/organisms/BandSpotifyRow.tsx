/** @Feature band */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useSpotifyConnection,
  useStartSpotifyAuthorization,
} from '../../lib/queries/spotify.queries';
import { useIsOnline } from '../../lib/online-status.hook';
import { BrandLogo } from '../atoms/BrandLogo';
import { composeClassName } from '../atoms/class-name.utils';
import { OfflineGlyph } from '../atoms/OfflineGlyph';
import { ListRow } from '../molecules/ListRow';
import { projectBandSpotifyRow } from './band-spotify-row.core';

export interface BandSpotifyRowProps {
  readonly className: string;
}

const DIMMED_CLASS = 'text-ink-faint hover:bg-transparent';
const DETAIL_CLASS = 'min-w-0 flex-1 break-words text-right text-meta text-ink-soft';

// @FollowsBlueprint organism-query-owning
export function BandSpotifyRow({ className }: BandSpotifyRowProps): JSX.Element {
  const { t } = useTranslation();
  const isOnline = useIsOnline();
  const connection = useSpotifyConnection();
  const startAuthorization = useStartSpotifyAuthorization();
  const row = projectBandSpotifyRow({
    connection: connection.data,
    isOnline,
    isStarting: startAuthorization.isPending,
  });
  const detail = row.stateKey === null ? row.accountName : t(row.stateKey);
  const content = (
    <>
      {row.isCutOff ? <OfflineGlyph size="sm" /> : <BrandLogo brand="spotify" />}
      {t('band.spotify.title')}
      <span className={DETAIL_CLASS}>{detail}</span>
    </>
  );

  if (row.actionKey === null) {
    return <div className={composeClassName(className, DIMMED_CLASS)}>{content}</div>;
  }
  return (
    <ListRow
      className={composeClassName(className, row.isCutOff && DIMMED_CLASS)}
      disabled={row.isDisabled}
      onClick={() => startAuthorization.mutate()}
      trailing={
        <span className={composeClassName('text-meta', !row.isCutOff && 'text-accent')}>
          {t(row.actionKey)}
        </span>
      }
    >
      {content}
    </ListRow>
  );
}
