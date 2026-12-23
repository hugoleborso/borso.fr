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
import {
  readTitleText,
  renderMarkdownToSafeHtml,
  renderTitleToSafeHtml,
} from '../../lib/markdown.utils';
import { usePage } from '../../lib/queries/brain.queries';
import { useFreshness } from '../../lib/queries/freshness.queries';
import {
  BRAIN_ROUTE,
  buildPageHref,
  selectPageLabel,
  selectPageName,
} from '../../lib/wikilinks.core';
import { selectFrontMatterEntries } from './front-matter-chips.core';
import { blankTitleLine } from './brain-page-title.core';
import { isPageLate } from './late-pages.core';

const NOT_FOUND_STATUS = 404;

function toPageLinks(paths: readonly string[]): PageLink[] {
  return paths.map((path) => ({ href: buildPageHref(path), path, label: selectPageName(path) }));
}

interface SummaryLineProps {
  readonly summarizedOn: string;
  readonly isLate: boolean;
}

function SummaryLine({ summarizedOn, isLate }: SummaryLineProps): JSX.Element {
  const { t } = useTranslation();
  const day = formatShortDay(summarizedOn, DISPLAY_LOCALE);
  return (
    <p
      className={composeClassName(
        'm-0 shrink-0 text-caption',
        isLate ? 'font-semibold text-danger' : 'text-ink-muted',
      )}
    >
      {t(isLate ? 'brain.page.summarized-late' : 'brain.page.summarized', { day })}
    </p>
  );
}

function discussLinkedPage(link: PageLink): void {
  openActionSheet({ title: link.label, subject: { kind: 'page', path: link.path } });
}

function buildLinkTab(value: string, name: string, paths: readonly string[]): ContentTab[] {
  if (paths.length === 0) return [];
  return [
    {
      value,
      label: `${name}\n${String(paths.length)}`,
      content: <PageLinkList links={toPageLinks(paths)} onLongPress={discussLinkedPage} />,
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
  const title = page.data?.title ?? selectPageLabel(path);
  const titleText = readTitleText(title);
  const press = usePressGesture({
    onLongPress: () => {
      openActionSheet({ title: titleText, subject: { kind: 'page', path } });
    },
  });
  const isNotFound =
    page.error !== null && 'status' in page.error && page.error.status === NOT_FOUND_STATUS;
  const text = blankTitleLine(page.data?.markdown ?? '');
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
        <MarkdownHeading html={renderTitleToSafeHtml(title)} onClick={onLinkClick} />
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
                  <FrontMatterChips
                    entries={selectFrontMatterEntries(page.data.frontMatter, (key) => t(key))}
                  />
                  {page.data.summarizedOn === null ? null : (
                    <SummaryLine
                      summarizedOn={page.data.summarizedOn}
                      isLate={isPageLate(freshness.data?.pages, path)}
                    />
                  )}
                  {hasText ? (
                    <LongText title={titleText} isCard>
                      <MarkdownContent
                        html={renderMarkdownToSafeHtml(text)}
                        onClick={onLinkClick}
                      />
                    </LongText>
                  ) : null}
                </>
              ),
            },
            ...buildLinkTab('incoming', t('brain.page.incoming'), page.data.incomingLinks),
            ...buildLinkTab('outgoing', t('brain.page.outgoing'), page.data.outgoingLinks),
          ]}
        />
      )}
    </ScreenFrame>
  );
}
