import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { ExternalLink } from '@/components/atoms/ExternalLink';
import { Modal } from '@/components/atoms/Modal';
import { Panel } from '@/components/atoms/Panel';
import { SectionTabs } from '@/components/atoms/SectionTabs';
import { StatusItem } from '@/components/atoms/StatusItem';
import { TabPanel } from '@/components/atoms/TabPanel';
import { listStockfishFiles, STOCKFISH_DISTRIBUTION } from '@/opponent/stockfish-distribution.core';

type CreditsSection = 'lichess' | 'wikipedia' | 'stockfish' | 'art';

const CREDITS_TABS_ID = 'credits';

const CREDITS_SECTIONS = [
  'lichess',
  'wikipedia',
  'stockfish',
  'art',
] as const satisfies readonly CreditsSection[];

const SECTION_LABEL_KEY_BY_SECTION = {
  lichess: 'credits.sections.lichess',
  wikipedia: 'credits.sections.wikipedia',
  stockfish: 'credits.sections.stockfish',
  art: 'looks.credits.section',
} as const satisfies Record<CreditsSection, string>;

const ART_CREDITS = [
  {
    id: 'tournament',
    url: 'https://github.com/chupinmaxime',
    nameKey: 'looks.credits.tournament.name',
    licenceKey: 'looks.credits.tournament.licence',
    descriptionKey: 'looks.credits.tournament.description',
    linkKey: 'looks.credits.tournament.link',
  },
  {
    id: 'classic',
    url: 'https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces',
    nameKey: 'looks.credits.classic.name',
    licenceKey: 'looks.credits.classic.licence',
    descriptionKey: 'looks.credits.classic.description',
    linkKey: 'looks.credits.classic.link',
  },
  {
    id: 'engraved',
    url: 'https://github.com/lichess-org/lila/tree/master/public/piece/merida',
    nameKey: 'looks.credits.engraved.name',
    licenceKey: 'looks.credits.engraved.licence',
    descriptionKey: 'looks.credits.engraved.description',
    linkKey: 'looks.credits.engraved.link',
  },
  {
    id: 'papercut',
    url: 'https://nikoichu.itch.io/',
    nameKey: 'looks.credits.papercut.name',
    licenceKey: 'looks.credits.papercut.licence',
    descriptionKey: 'looks.credits.papercut.description',
    linkKey: 'looks.credits.papercut.link',
  },
  {
    id: 'font-awesome',
    url: 'https://fontawesome.com/license/free',
    nameKey: 'looks.credits.font-awesome.name',
    licenceKey: 'looks.credits.font-awesome.licence',
    descriptionKey: 'looks.credits.font-awesome.description',
    linkKey: 'looks.credits.font-awesome.link',
  },
] as const;

const SCREEN_CLASS =
  'flex flex-col gap-4 short:gap-2 short:[&_section]:gap-2 shorter:gap-1 shorter:[&_section]:gap-1 shorter:[&_section]:pt-0 shorter:[&_p]:text-base shorter:[&_p]:leading-snug shorter:[&_p+a]:-mt-2 shorter:[&_a:last-child]:-mb-2 shorter:[&_a]:relative shorter:[&_a]:z-1 ' +
  'shorter:[&>[role=tabpanel]]:gap-2 w-full max-w-xl mx-auto';

const LICHESS_PUZZLES_URL = 'https://database.lichess.org/#puzzles';
const LICHESS_DATASET_URL = 'https://github.com/lichess-org/chess-openings';
const WIKIPEDIA_ARTICLE_URL = 'https://en.wikipedia.org/wiki/Albin_Countergambit';
const STOCKFISH_LICENCE_URL = `/${STOCKFISH_DISTRIBUTION.publicFolder}/${STOCKFISH_DISTRIBUTION.files.licence.fileName}`;

function StockfishDigests() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const title = t('credits.stockfish.digests');
  return (
    <>
      <Button label={title} onActivate={() => setIsOpen(true)} />
      {isOpen ? (
        <Modal
          title={title}
          closeLabel={t('credits.stockfish.close-digests')}
          isTextViewer
          onClose={() => setIsOpen(false)}
        >
          <div className="flex flex-col font-mono text-xs break-all">
            {listStockfishFiles().map((file) => (
              <StatusItem key={file.fileName} label={file.fileName} value={file.sha256} />
            ))}
          </div>
        </Modal>
      ) : null}
    </>
  );
}

// @FollowsBlueprint organism-table-dispatch
export function CreditsScreen() {
  const { t } = useTranslation();
  const [shownSection, setShownSection] = useState<CreditsSection>('lichess');
  return (
    <div className={SCREEN_CLASS}>
      <DisplayTitle text={t('credits.title')} size="screen" />
      <SectionTabs
        tabs={CREDITS_SECTIONS.map((section) => ({
          id: section,
          label: t(SECTION_LABEL_KEY_BY_SECTION[section]),
        }))}
        selectedId={shownSection}
        ariaLabel={t('credits.sections.aria-label')}
        idPrefix={CREDITS_TABS_ID}
        onSelect={setShownSection}
      />
      <TabPanel idPrefix={CREDITS_TABS_ID} tabId="lichess" isSelected={shownSection === 'lichess'}>
        <Panel title={t('credits.lichess.name')}>
          <p className="font-bold">{t('credits.lichess.licence')}</p>
          <p className="max-w-[65ch]">{t('credits.lichess.description')}</p>
          <ExternalLink href={LICHESS_DATASET_URL} label={t('credits.lichess.link')} />
        </Panel>
        <Panel title={t('looks.credits.puzzles.name')}>
          <p className="font-bold">{t('looks.credits.puzzles.licence')}</p>
          <p className="max-w-[65ch]">{t('looks.credits.puzzles.description')}</p>
          <ExternalLink href={LICHESS_PUZZLES_URL} label={t('looks.credits.puzzles.link')} />
        </Panel>
      </TabPanel>
      <TabPanel
        idPrefix={CREDITS_TABS_ID}
        tabId="wikipedia"
        isSelected={shownSection === 'wikipedia'}
      >
        <Panel title={t('credits.wikipedia.name')}>
          <p className="font-bold">{t('credits.wikipedia.licence')}</p>
          <p className="max-w-[65ch]">{t('credits.wikipedia.description')}</p>
          <ExternalLink href={WIKIPEDIA_ARTICLE_URL} label={t('credits.wikipedia.link')} />
        </Panel>
      </TabPanel>
      <TabPanel idPrefix={CREDITS_TABS_ID} tabId="art" isSelected={shownSection === 'art'}>
        <ul aria-label={t('looks.credits.section')} className="flex flex-col gap-5 shorter:gap-2">
          {ART_CREDITS.map((credit) => (
            <li key={credit.id}>
              <Panel title={t(credit.nameKey)}>
                <p className="font-bold">{t(credit.licenceKey)}</p>
                <p className="max-w-[65ch]">{t(credit.descriptionKey)}</p>
                <ExternalLink href={credit.url} label={t(credit.linkKey)} />
              </Panel>
            </li>
          ))}
        </ul>
      </TabPanel>
      <TabPanel
        idPrefix={CREDITS_TABS_ID}
        tabId="stockfish"
        isSelected={shownSection === 'stockfish'}
      >
        <Panel title={t('credits.stockfish.name', { version: STOCKFISH_DISTRIBUTION.version })}>
          <p className="font-bold">{t('credits.stockfish.licence')}</p>
          <p className="max-w-[65ch]">{t('credits.stockfish.description')}</p>
          <ExternalLink
            href={STOCKFISH_DISTRIBUTION.sourceUrl}
            label={t('credits.stockfish.source-link', { tag: STOCKFISH_DISTRIBUTION.upstreamTag })}
          />
          <ExternalLink href={STOCKFISH_LICENCE_URL} label={t('credits.stockfish.licence-link')} />
          <StockfishDigests />
        </Panel>
      </TabPanel>
    </div>
  );
}
