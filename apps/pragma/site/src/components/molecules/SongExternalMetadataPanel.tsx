/** @Feature songs */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import { formatDuration } from './song-duration.utils';

interface SongExternalMetadataPanelProps {
  readonly album: string;
  readonly durationSeconds: number | null;
  readonly deezerTrackId: string | null;
  readonly tags: readonly string[];
  readonly isrcs: readonly string[];
}

const FACT_CLASS = 'flex flex-wrap gap-x-2 sm:block';
const WIDE_FACT_CLASS = composeClassName('col-span-2', FACT_CLASS);

// @FollowsBlueprint molecule-presentational
export function SongExternalMetadataPanel({
  album,
  durationSeconds,
  deezerTrackId,
  tags,
  isrcs,
}: SongExternalMetadataPanelProps): JSX.Element | null {
  const { t } = useTranslation();
  const hasContent =
    album.length > 0 ||
    durationSeconds !== null ||
    deezerTrackId !== null ||
    tags.length > 0 ||
    isrcs.length > 0;
  if (!hasContent) return null;
  const labelClass = 'text-label tracking-wider uppercase text-ink-soft font-medium';
  return (
    <section className="flex shrink-0 flex-col gap-1 rounded-md border border-rule bg-sunk px-3 py-2 sm:gap-2 sm:p-3">
      <h3 className={labelClass}>{t('catalog.externalMetadata')}</h3>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-meta">
        {album.length > 0 ? (
          <div className={WIDE_FACT_CLASS}>
            <dt className="text-ink-soft">{t('catalog.album')}</dt>
            <dd className="min-w-0 text-ink">{album}</dd>
          </div>
        ) : null}
        {durationSeconds === null ? null : (
          <div className={FACT_CLASS}>
            <dt className="text-ink-soft">{t('catalog.duration')}</dt>
            <dd className="text-ink font-mono">{formatDuration(durationSeconds)}</dd>
          </div>
        )}
        {deezerTrackId === null ? null : (
          <div className={FACT_CLASS}>
            <dt className="text-ink-soft">{t('catalog.deezerTrackId')}</dt>
            <dd className="text-ink font-mono break-all">{deezerTrackId}</dd>
          </div>
        )}
        {isrcs.length > 0 ? (
          <div className={WIDE_FACT_CLASS}>
            <dt className="text-ink-soft">{t('catalog.isrcs')}</dt>
            <dd className="text-ink font-mono">{isrcs.join(', ')}</dd>
          </div>
        ) : null}
        {tags.length > 0 ? (
          <div className={WIDE_FACT_CLASS}>
            <dt className="text-ink-soft">{t('catalog.tags')}</dt>
            <dd className="flex flex-wrap gap-1">
              {tags.map((tag) => (
                <Chip key={tag} className="uppercase tracking-wider">
                  {tag}
                </Chip>
              ))}
            </dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}
