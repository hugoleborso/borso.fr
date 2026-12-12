import { useTranslation } from 'react-i18next';
import { DashedYearRow } from '../components/atoms/DashedYearRow';
import { Show } from '../components/atoms/Show';
import { ArchivedEditionCard } from '../components/organisms/ArchivedEditionCard';
import { listArchivedEditions, listUpcomingEditions } from '../components/organisms/spectator.core';
import { useEditionList } from '../lib/queries/editions';

// @FollowsBlueprint route-list-page
export function ArchivesPage() {
  const { t, i18n } = useTranslation();
  const editionList = useEditionList();
  const archives = listArchivedEditions(editionList.data?.editions ?? []);
  const upcoming = listUpcomingEditions(editionList.data?.editions ?? []);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
          {t('archives.eyebrow')}
        </span>
        <h1 className="m-0 font-display text-[32px] font-black uppercase leading-none">
          {t('archives.title')}
        </h1>
        <span className="font-mono text-[12px] uppercase text-ink-3">
          {t('archives.edition-count', { count: archives.length })}
        </span>
      </header>
      <Show when={archives.length === 0}>
        <p className="m-0 border-2 border-ink bg-card p-4 text-ink-3">{t('archives.empty')}</p>
      </Show>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {archives.map((edition) => (
          <ArchivedEditionCard key={edition.slug} edition={edition} locale={i18n.language} />
        ))}
        {upcoming.map((edition) => (
          <DashedYearRow
            key={edition.slug}
            year={new Date(edition.startsAt).getFullYear()}
            label={t('archives.upcoming')}
          />
        ))}
      </div>
    </div>
  );
}
