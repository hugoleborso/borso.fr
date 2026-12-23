import type { PageTitles } from '@domain/markdown-page.core';
import type { JSX } from 'react';
import { SourceRow } from '../molecules/SourceRow';
import { buildPageNamer } from '../../lib/plain-text.core';
import { buildPageHref } from '../../lib/wikilinks.core';
import { classifySource } from './source-reference.core';

export interface SourceViewProps {
  readonly source: string;
  readonly pageTitles: PageTitles | undefined;
}

// @FollowsBlueprint organism-presentational
export function SourceView({ source, pageTitles }: SourceViewProps): JSX.Element {
  const reference = classifySource(source);
  if (reference.kind === 'link') {
    return (
      <SourceRow icon="external" href={reference.href}>
        {reference.href}
      </SourceRow>
    );
  }
  if (reference.kind === 'text') return <SourceRow icon="mail">{reference.text}</SourceRow>;
  return (
    <SourceRow icon="source" page={buildPageHref(reference.path)}>
      {buildPageNamer(pageTitles, (path) => path)(reference.path)}
    </SourceRow>
  );
}
