import type { PageTitles } from '@domain/markdown-page.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { MarkdownContent } from '../atoms/MarkdownContent';
import { ContentTabs } from '../molecules/ContentTabs';
import { EmptyState } from '../molecules/EmptyState';
import { LongText } from '../molecules/LongText';
import { QueryState } from '../molecules/QueryState';
import { useInAppLinkClick } from '../../lib/in-app-link.hook';
import { renderMarkdownToSafeHtml } from '../../lib/markdown.utils';
import { usePage } from '../../lib/queries/brain.queries';
import { readTitleText } from '../../lib/plain-text.core';
import { normalisePagePath } from '../../lib/wikilinks.core';
import { blankTitleLine } from './brain-page-title.core';
import { describeCommitmentTabs } from './commitment-tabs.core';
import { SourceList } from './SourceList';

const NOT_FOUND_STATUS = 404;

export interface CommitmentWithSourcesProps {
  readonly path: string;
  readonly ownSource?: string;
  readonly ownTitles: PageTitles | undefined;
  readonly isTitleAbove?: boolean;
}

interface CommitmentTextProps {
  readonly path: string;
  readonly isTitleAbove: boolean;
}

function CommitmentText({ path, isTitleAbove }: CommitmentTextProps): JSX.Element {
  const { t } = useTranslation();
  const page = usePage(normalisePagePath(path));
  const onLinkClick = useInAppLinkClick();
  const isNotFound =
    page.error !== null && 'status' in page.error && page.error.status === NOT_FOUND_STATUS;
  if (isNotFound) return <EmptyState icon="commitment" label={t('brain.page.not-found')} />;
  if (page.data === undefined) {
    return <QueryState isPending={page.isPending} onRetry={() => void page.refetch()} />;
  }
  const { title, markdown, pageTitles } = page.data;
  const titleText = readTitleText(title, pageTitles);
  const text = blankTitleLine(markdown);
  return (
    <LongText
      title={titleText}
      titleLine={
        isTitleAbove ? null : (
          <div className="mb-2 last:mb-0 in-data-text-viewer:[&_h3]:text-reading">
            <MarkdownContent
              html={renderMarkdownToSafeHtml(`### ${title}`, pageTitles)}
              onClick={onLinkClick}
            />
          </div>
        )
      }
      frame="card"
    >
      {text.trim() === '' ? undefined : (
        <MarkdownContent html={renderMarkdownToSafeHtml(text, pageTitles)} onClick={onLinkClick} />
      )}
    </LongText>
  );
}

// @FollowsBlueprint organism-query-owning
export function CommitmentWithSources({
  path,
  ownSource,
  ownTitles,
  isTitleAbove = false,
}: CommitmentWithSourcesProps): JSX.Element {
  const { t } = useTranslation();
  const page = usePage(normalisePagePath(path));
  const { isTextShown, sources } = describeCommitmentTabs(page.data, ownSource, isTitleAbove);
  return (
    <ContentTabs
      tabs={[
        ...(isTextShown
          ? [
              {
                value: 'commitment',
                label: t('detail.commitment'),
                content: <CommitmentText path={path} isTitleAbove={isTitleAbove} />,
              },
            ]
          : []),
        ...(sources.length === 0
          ? []
          : [
              {
                value: 'sources',
                label: t('detail.sources'),
                content: (
                  <SourceList
                    sources={sources}
                    pageTitles={{ ...ownTitles, ...page.data?.pageTitles }}
                  />
                ),
              },
            ]),
      ]}
    />
  );
}
