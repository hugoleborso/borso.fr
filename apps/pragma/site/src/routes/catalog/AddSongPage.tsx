/** @Feature songs */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../components/molecules/PageHeader';
import { AddSongForm } from '../../components/organisms/AddSongForm';
import { ADD_SONG_TITLE_PARAMETER } from './add-song.core';

// @FollowsBlueprint route-list-page
export function AddSongPage(): JSX.Element {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  return (
    <section
      data-fits-screen
      className="flex min-h-0 max-w-3xl flex-1 flex-col gap-2 px-4 pt-2 low-phone:pt-1 sm:px-9 sm:pt-7"
    >
      <PageHeader
        back={{ to: '/catalog', label: t('catalog.title') }}
        title={t('catalog.addSongTitle')}
        className="mb-1 sm:mb-2 lg:mb-2"
      />
      <AddSongForm initialTitle={searchParams.get(ADD_SONG_TITLE_PARAMETER) ?? ''} />
    </section>
  );
}
