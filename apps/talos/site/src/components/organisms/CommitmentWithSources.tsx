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
import { normalisePagePath } from '../../lib/wikilinks.core';
import { mergeSources, readSourceList } from './source-reference.core';
import { SourceList } from './SourceList';

const NOT_FOUND_STATUS = 404;

export interface CommitmentWithSourcesProps {
  readonly path: string;
  readonly ownSource?: string;
}

function CommitmentText({ path }: { readonly path: string }): JSX.Element {
  const { t } = useTranslation();
  const page = usePage(normalisePagePath(path));
  const onLinkClick = useInAppLinkClick();
  const isNotFound =
    page.error !== null && 'status' in page.error && page.error.status === NOT_FOUND_STATUS;
  if (isNotFound) return <EmptyState icon="commitment" label={t('brain.page.not-found')} />;
  if (page.data === undefined) {
    return <QueryState isPending={page.isPending} onRetry={() => void page.refetch()} />;
  }
  return (
    <LongText title={page.data.title} isCard>
      <MarkdownContent html={renderMarkdownToSafeHtml(page.data.markdown)} onClick={onLinkClick} />
    </LongText>
  );
}

// @FollowsBlueprint organism-query-owning
export function CommitmentWithSources({
  path,
  ownSource,
}: CommitmentWithSourcesProps): JSX.Element | null {
  const { t } = useTranslation();
  const page = usePage(normalisePagePath(path));
  const sources = mergeSources(ownSource, readSourceList(page.data?.frontMatter.sources));
  return (
    <ContentTabs
      tabs={[
        {
          value: 'commitment',
          label: t('detail.commitment'),
          content: <CommitmentText path={path} />,
        },
        ...(sources.length === 0
          ? []
          : [
              {
                value: 'sources',
                label: t('detail.sources'),
                content: <SourceList sources={sources} />,
              },
            ]),
      ]}
    />
  );
}
