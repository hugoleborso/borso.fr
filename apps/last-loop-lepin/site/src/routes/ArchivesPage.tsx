import { useTranslation } from 'react-i18next';
import { DashedYearRow } from '../components/atoms/DashedYearRow';
import { WhenRead } from '../components/molecules/WhenRead';
import { Screen } from '../components/atoms/Screen';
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
    <Screen width="cards">
      <header className="flex items-baseline justify-between gap-3">
        <h1 className="m-0 font-display text-[32px] snug:text-[24px] font-black uppercase leading-none">
          {t('archives.title')}
        </h1>
        <span className="font-mono text-[12px] uppercase text-ink-3">
          <Show when={editionList.data !== undefined}>
            {t('archives.edition-count', { count: archives.length })}
          </Show>
        </span>
      </header>
      <WhenRead isRead={editionList.data !== undefined}>
        <Show when={archives.length === 0}>
          <p className="m-0 border-2 border-ink bg-card p-4 text-ink-3">{t('archives.empty')}</p>
        </Show>
      </WhenRead>
      <ul
        aria-label={t('archives.title')}
        // eslint-disable-next-line borso/no-vertical-scroll-container -- The edition cards are the one list of this screen, under a title that stays.
        className="m-0 grid min-h-0 flex-1 list-none grid-cols-1 content-start gap-4 overflow-y-auto p-0 md:grid-cols-2"
      >
        {archives.map((edition) => (
          <li key={edition.slug}>
            <ArchivedEditionCard edition={edition} locale={i18n.language} />
          </li>
        ))}
        {upcoming.map((edition) => (
          <li key={edition.slug}>
            <DashedYearRow
              year={new Date(edition.startsAt).getFullYear()}
              label={t('archives.upcoming')}
            />
          </li>
        ))}
      </ul>
    </Screen>
  );
}
