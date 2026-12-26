/** @Feature songs */

import type { JSX, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { SongRecord } from '../../lib/queries/songs.queries';
import { isExtremeName, selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import { AlbumCover } from '../atoms/AlbumCover';
import { composeClassName } from '../atoms/class-name.utils';
import { ButtonLink } from '../atoms/ButtonLink';
import { RecordName } from '../atoms/RecordName';
import { PageHeader } from '../molecules/PageHeader';
import { SongPreviewButton } from '../molecules/SongPreviewButton';
import { StatusChip } from '../molecules/StatusChip';

export interface SongDetailHeaderProps {
  readonly song: Pick<SongRecord, 'id' | 'title' | 'artist' | 'status' | 'deezerAlbumId'>;
  readonly previewUrl: string | null;
  readonly children: ReactNode;
}

const ARTIST_CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'text-body',
  long: 'text-meta sm:text-body',
  longest: 'text-meta sm:text-body',
};

// @FollowsBlueprint organism-presentational
export function SongDetailHeader({
  song,
  previewUrl,
  children,
}: SongDetailHeaderProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <PageHeader
      isTightOnLowPhone
      className="mb-0 sm:mb-0 lg:mb-0 computer-with-strip:pt-0 computer-with-strip:pb-0"
      back={{ to: '/catalog', label: t('catalog.title') }}
      leading={
        <div className="relative shrink-0 pr-2 pb-2">
          <AlbumCover title={song.title} deezerAlbumId={song.deezerAlbumId} size="sheet" />
          {previewUrl === null ? null : (
            <SongPreviewButton
              previewUrl={previewUrl}
              className="absolute right-0 bottom-0 shadow-cover ring-2 ring-paper"
            />
          )}
        </div>
      }
      title={song.title}
      subtitle={
        <span
          className={composeClassName(
            'mt-1 block',
            isExtremeName(song.artist) && 'low-phone:flex low-phone:items-center low-phone:gap-1',
          )}
        >
          {song.artist.length > 0 ? (
            <RecordName
              name={song.artist}
              keptLines="one"
              isInList={false}
              className={composeClassName(
                'inline',
                ARTIST_CLASS_BY_SIZE[selectTitleSize(song.artist)],
              )}
            >
              {song.artist}{' '}
            </RecordName>
          ) : null}
          <span className="low-phone:shrink-0">
            <StatusChip status={song.status} />
          </span>
        </span>
      }
      actions={
        <ButtonLink
          to={`/catalog/${song.id}/edit`}
          variant="secondary"
          icon="edit"
          labelDisplay="wide-only"
        >
          {t('common.edit')}
        </ButtonLink>
      }
    >
      <div className="flex flex-col gap-2 low-phone:gap-0.5 computer-with-strip:gap-1">
        {children}
      </div>
    </PageHeader>
  );
}
