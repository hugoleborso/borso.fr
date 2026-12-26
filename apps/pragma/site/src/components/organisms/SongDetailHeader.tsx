/** @Feature songs */

import type { JSX, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { SongRecord } from '../../lib/queries/songs.queries';
import { isExtremeName, selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import { composeClassName } from '../atoms/class-name.utils';
import { ButtonLink } from '../atoms/ButtonLink';
import { RecordName } from '../atoms/RecordName';
import { PageHeader } from '../molecules/PageHeader';
import { SongPreviewButton } from '../molecules/SongPreviewButton';
import { StatusChip } from '../molecules/StatusChip';
import { SongCover } from '../molecules/SongCover';

export interface SongDetailHeaderProps {
  readonly song: Pick<
    SongRecord,
    'id' | 'title' | 'artist' | 'status' | 'deezerAlbumId' | 'sourceTracks'
  >;
  readonly previewUrl: string | null;
  readonly children: ReactNode;
}

const ARTIST_CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'text-body',
  long: 'text-meta max-sm:short-screen:leading-tight sm:text-body',
  longest: 'text-meta max-sm:short-screen:leading-tight sm:text-body',
};

// @FollowsBlueprint organism-presentational
export function SongDetailHeader({
  song,
  previewUrl,
  children,
}: SongDetailHeaderProps): JSX.Element {
  const { t } = useTranslation();
  const hasSourceTracks = song.sourceTracks.length > 0;

  return (
    <PageHeader
      isTightOnLowPhone
      isBackBesideCover={hasSourceTracks}
      className="mb-0 sm:mb-0 lg:mb-0 computer-with-strip:pt-0 computer-with-strip:pb-0 max-sm:short-screen:pb-1 max-sm:short-screen:[&_[data-page-header-children]]:mt-1"
      back={{ to: '/catalog', label: t('catalog.title') }}
      leading={
        <div
          className={composeClassName(
            'relative shrink-0 pr-2 pb-2',
            hasSourceTracks && 'low-phone:pb-0',
          )}
        >
          <SongCover
            title={song.title}
            deezerAlbumId={song.deezerAlbumId}
            sourceTracks={song.sourceTracks}
            size="sheet"
            className={
              hasSourceTracks ? 'low-phone:size-14 low-phone-with-strip:size-11' : undefined
            }
          />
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
            'mt-1 block max-sm:short-screen:mt-0 max-sm:short-screen:leading-tight',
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
