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
import { OneLineChoice } from '../molecules/OneLineChoice';
import { ReadableText } from '../molecules/ReadableText';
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
  const options = names.map((name, index) => ({ value: String(index), label: name }));
  const pickLink = (value: string): void => setPickedIndex(Number(value));
  const isChoiceShown = links.length >= FEWEST_LINKS_TO_CHOOSE_FROM;
  return (
    <>
      {isChoiceShown ? (
        <OneLineChoice
          label={t('catalog.linksTitle')}
          options={options}
          value={String(shownIndex)}
          onChange={pickLink}
        >
          <SegmentedChoice
            legend={t('catalog.linksTitle')}
            options={options}
            value={String(shownIndex)}
            onChange={pickLink}
          />
        </OneLineChoice>
      ) : null}
      <div className="min-h-30 grow basis-0 lg:max-h-96">
        <SongEmbed
          key={shownLink.url}
          embed={resolveEmbed(shownLink.url)}
          title={`${shownLink.provider}-${shownLink.url}`}
        />
      </div>
      {shownLink.comment.length > 0 ? (
        <ReadableText
          name={names[shownIndex] ?? ''}
          text={shownLink.comment}
          className="shrink-0 text-meta text-ink-soft"
        />
      ) : null}
    </>
  );
}
