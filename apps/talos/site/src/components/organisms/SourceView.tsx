import type { JSX } from 'react';
import { SourceRow } from '../molecules/SourceRow';
import { buildPageHref } from '../../lib/wikilinks.core';
import { classifySource } from './source-reference.core';

export interface SourceViewProps {
  readonly source: string;
}

// @FollowsBlueprint organism-presentational
export function SourceView({ source }: SourceViewProps): JSX.Element {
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
      {reference.path}
    </SourceRow>
  );
}
