/** @Feature songs */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveEmbed } from '../../lib/embed.utils';
import type { SongRecord } from '../../lib/queries/songs.queries';
import {
  nameSongLinks,
  selectShownLinkIndex,
  SONG_LINK_PROVIDER_LABEL_KEY,
} from '../../routes/catalog/song-links.core';
import { EmptyState } from '../molecules/EmptyState';
import { SegmentedChoice } from '../molecules/SegmentedChoice';
import { SongEmbed } from '../molecules/SongEmbed';

export interface SongLinksPanelProps {
  readonly links: SongRecord['links'];
}

const FEWEST_LINKS_TO_CHOOSE_FROM = 2;

// @FollowsBlueprint organism-presentational
export function SongLinksPanel({ links }: SongLinksPanelProps): JSX.Element {
  const { t } = useTranslation();
  const [pickedIndex, setPickedIndex] = useState(0);
  const shownIndex = selectShownLinkIndex(pickedIndex, links.length);
  const shownLink = links[shownIndex];
  if (shownLink === undefined) return <EmptyState icon="link">{t('catalog.noLinks')}</EmptyState>;
  const names = nameSongLinks(links, (provider) => t(SONG_LINK_PROVIDER_LABEL_KEY[provider]));
  const isChoiceShown = links.length >= FEWEST_LINKS_TO_CHOOSE_FROM;
  return (
    <>
      {isChoiceShown ? (
        <SegmentedChoice
          legend={t('catalog.linksTitle')}
          options={names.map((name, index) => ({ value: String(index), label: name }))}
          value={String(shownIndex)}
          onChange={(value) => setPickedIndex(Number(value))}
        />
      ) : null}
      <div className="min-h-24 flex-1 lg:max-h-96">
        <SongEmbed
          key={shownLink.url}
          embed={resolveEmbed(shownLink.url)}
          title={`${shownLink.provider}-${shownLink.url}`}
        />
      </div>
      {shownLink.comment.length > 0 ? (
        <p className="m-0 line-clamp-2 shrink-0 text-meta text-ink-soft">{shownLink.comment}</p>
      ) : null}
    </>
  );
}
