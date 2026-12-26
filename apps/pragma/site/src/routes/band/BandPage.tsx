/** @Feature band */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../../components/atoms/Icon';
import { PageHeader } from '../../components/molecules/PageHeader';
import { SectionTabs } from '../../components/molecules/SectionTabs';
import { BandLinksSection } from '../../components/organisms/BandLinksSection';
import { BandSpotifyRow } from '../../components/organisms/BandSpotifyRow';
import { BAND_DESTINATIONS } from './band-destinations.core';
import { BAND_PAGE_PART_PARAM, type BandPagePart, readBandPagePart } from './band-page.core';

const ROW_CLASS =
  'flex min-h-11 items-center gap-3 border-b border-rule py-3 text-body text-ink no-underline ' +
  'group-last:border-b-0 hover:bg-hover short-screen:py-2 ' +
  'focus-visible:outline-3 focus-visible:outline-focus';

// @FollowsBlueprint route-list-page
export function BandPage(): JSX.Element {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [pinnedArea, setPinnedArea] = useState<HTMLElement | null>(null);
  const part = readBandPagePart(searchParams.get(BAND_PAGE_PART_PARAM));
  const showPart = (nextPart: BandPagePart): void => {
    setSearchParams({ [BAND_PAGE_PART_PARAM]: nextPart }, { replace: true });
  };

  const contentByPart: Readonly<Record<BandPagePart, JSX.Element>> = {
    menu: (
      <nav aria-label={t('band.linksLabel')}>
        <ul className="m-0 list-none p-0">
          {BAND_DESTINATIONS.map((destination) => (
            <li key={destination.to} className="group">
              <Link to={destination.to} className={ROW_CLASS}>
                <Icon name={destination.icon} className="text-accent" />
                {t(destination.labelKey)}
                <Icon name="chevR" className="ml-auto text-ink-faint" />
              </Link>
            </li>
          ))}
          <li className="group">
            <BandSpotifyRow className={ROW_CLASS} />
          </li>
        </ul>
      </nav>
    ),
    links: <BandLinksSection pinnedArea={pinnedArea} />,
  };

  return (
    <section className="px-4 sm:px-9 py-4 sm:py-7 max-w-[960px] short-screen:pt-1 short-screen:pb-0">
      <PageHeader
        title={t('band.title')}
        className="short-screen:pt-(--top-inset) short-screen:pb-0"
      >
        <SectionTabs
          label={t('band.partsLabel')}
          tabs={[
            { value: 'menu', label: t('band.title'), icon: 'members' },
            { value: 'links', label: t('bandLinks.title'), icon: 'link' },
          ]}
          value={part}
          onChange={showPart}
        />
        <div ref={setPinnedArea} />
      </PageHeader>
      {contentByPart[part]}
    </section>
  );
}
