import type { PageTitles } from '@domain/markdown-page.core';
import type { JSX } from 'react';
import { Card } from '../atoms/Card';
import { ScrollingList } from '../atoms/ScrollingList';
import { SourceView } from './SourceView';

export interface SourceListProps {
  readonly sources: readonly string[];
  readonly pageTitles: PageTitles | undefined;
}

// @FollowsBlueprint organism-presentational
export function SourceList({ sources, pageTitles }: SourceListProps): JSX.Element {
  return (
    <Card padding="none" className="flex flex-col min-h-0 overflow-hidden">
      <ScrollingList className="divide-y divide-line">
        {sources.map((source) => (
          <li key={source}>
            <SourceView source={source} pageTitles={pageTitles} />
          </li>
        ))}
      </ScrollingList>
    </Card>
  );
}
