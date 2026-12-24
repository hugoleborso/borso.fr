import type { PageTitles } from '@domain/markdown-page.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { MarkdownContent } from '../atoms/MarkdownContent';
import { MarkdownHeading } from '../atoms/MarkdownHeading';
import { ScreenFrame } from '../atoms/ScreenFrame';
import { composeClassName } from '../atoms/class-name.utils';
import { type ContentTab, ContentTabs } from '../molecules/ContentTabs';
import { FrontMatterChips } from '../molecules/FrontMatterChips';
import { type PageLink, PageLinkList } from '../molecules/PageLinkList';
import { EmptyState } from '../molecules/EmptyState';
import { LongText } from '../molecules/LongText';
import { QueryState } from '../molecules/QueryState';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { useBackNavigation } from '../../lib/back-navigation.hook';
import { DISPLAY_LOCALE, formatShortDay } from '../../lib/calendar-day.utils';
import { useInAppLinkClick } from '../../lib/in-app-link.hook';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';
import { renderMarkdownToSafeHtml, renderTitleToSafeHtml } from '../../lib/markdown.utils';
import { buildPageNamer, readTitleText } from '../../lib/plain-text.core';
import { usePage } from '../../lib/queries/brain.queries';
import { useFreshness } from '../../lib/queries/freshness.queries';
import { BRAIN_ROUTE, buildPageHref, selectPageName } from '../../lib/wikilinks.core';
import { selectFrontMatterEntries } from './front-matter-chips.core';
import { blankTitleLine } from './brain-page-title.core';
import { isPageLate, selectSummaryLineKey } from './late-pages.core';

const NOT_FOUND_STATUS = 404;

function toPageLinks(paths: readonly string[], pageTitles: PageTitles | undefined): PageLink[] {
  const namePage = buildPageNamer(pageTitles);
  return paths.map((path) => ({ href: buildPageHref(path), path, label: namePage(path) }));
}

interface SummaryLineProps {
  readonly summarizedOn: string;
  readonly isLate: boolean;
  readonly chips: readonly (readonly [string, string])[];
}

function SummaryLine({ summarizedOn, isLate, chips }: SummaryLineProps): JSX.Element | null {
  const { t } = useTranslation();
  const lineKey = selectSummaryLineKey(summarizedOn, isLate, chips);
  if (lineKey === null) return null;
  return (
    <p
      className={composeClassName(
        'm-0 shrink-0 text-caption',
        isLate ? 'font-semibold text-danger' : 'text-ink-muted',
      )}
    >
      {t(lineKey, { day: formatShortDay(summarizedOn, DISPLAY_LOCALE) })}
    </p>
  );
}

function discussLinkedPage(link: PageLink): void {
  openActionSheet({ title: link.label, subject: { kind: 'page', path: link.path } });
}

function buildLinkTab(
  value: string,
  name: string,
  paths: readonly string[],
  pageTitles: PageTitles | undefined,
): ContentTab[] {
  if (paths.length === 0) return [];
  return [
    {
      value,
      label: `${name}\n${String(paths.length)}`,
      content: (
        <PageLinkList links={toPageLinks(paths, pageTitles)} onLongPress={discussLinkedPage} />
      ),
    },
  ];
}

export interface BrainPageViewProps {
  readonly path: string;
}

// @FollowsBlueprint organism-query-owning
export function BrainPageView({ path }: BrainPageViewProps): JSX.Element {
  const { t } = useTranslation();
  const goBack = useBackNavigation(BRAIN_ROUTE);
  const page = usePage(path);
  const freshness = useFreshness();
  const onLinkClick = useInAppLinkClick();
  const pageTitles = page.data?.pageTitles;
  const title = page.data?.title ?? selectPageName(path);
  const titleText = readTitleText(title, pageTitles);
  const press = usePressGesture({
    onLongPress: () => {
      openActionSheet({ title: titleText, subject: { kind: 'page', path } });
    },
  });
  const isNotFound =
    page.error !== null && 'status' in page.error && page.error.status === NOT_FOUND_STATUS;
  const text = blankTitleLine(page.data?.markdown ?? '');
  const chips = selectFrontMatterEntries(page.data?.frontMatter ?? {}, (key) => t(key), pageTitles);
  const hasText = text.trim() !== '';

  return (
    <ScreenFrame className="pt-2 pb-3">
      <div
        {...press.handlers}
        className={composeClassName(
          'flex items-center gap-1 -ml-3 mb-2 shrink-0',
          PRESSABLE_CLASS_NAME,
        )}
      >
        <Button variant="quiet" size="icon" aria-label={t('brain.page.back')} onClick={goBack}>
          <Icon name="back" size={22} />
        </Button>
        <div className="flex flex-col min-w-0 flex-1 max-h-18">
          <LongText
            title={titleText}
            titleLine={
              <MarkdownHeading
                html={renderTitleToSafeHtml(title, pageTitles)}
                onClick={onLinkClick}
              />
            }
          />
        </div>
      </div>
      {isNotFound ? <EmptyState icon="search" label={t('brain.page.not-found')} /> : null}
      {page.data === undefined && !isNotFound ? (
        <QueryState isPending={page.isPending} onRetry={() => void page.refetch()} />
      ) : null}
      {page.data === undefined ? null : (
        <ContentTabs
          key={path}
          tabs={[
            {
              value: 'text',
              label: t('brain.page.text'),
              content: (
                <>
                  <FrontMatterChips entries={chips} />
                  {page.data.summarizedOn === null ? null : (
                    <SummaryLine
                      summarizedOn={page.data.summarizedOn}
                      isLate={isPageLate(freshness.data?.pages, path)}
                      chips={chips}
                    />
                  )}
                  {hasText ? (
                    <LongText title={titleText} frame="card">
                      <MarkdownContent
                        html={renderMarkdownToSafeHtml(text, pageTitles)}
                        onClick={onLinkClick}
                      />
                    </LongText>
                  ) : null}
                </>
              ),
            },
            ...buildLinkTab(
              'incoming',
              t('brain.page.incoming'),
              page.data.incomingLinks,
              pageTitles,
            ),
            ...buildLinkTab(
              'outgoing',
              t('brain.page.outgoing'),
              page.data.outgoingLinks,
              pageTitles,
            ),
          ]}
        />
      )}
    </ScreenFrame>
  );
}
