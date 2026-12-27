import { type JSX, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type AroundNode,
  findExactTitle,
  isSuggestionPick,
  listSearchTitles,
  matchSearch,
} from './around-layout.core';

export interface AroundSearchProps {
  readonly nodes: readonly AroundNode[];
  readonly degrees: ReadonlyMap<string, number>;
  readonly centreTitle: string;
  readonly onCentre: (pageId: string) => void;
}

const SEARCH_FIELD = 'search';

// @FollowsBlueprint organism-presentational
export function AroundSearch({
  nodes,
  degrees,
  centreTitle,
  onCentre,
}: AroundSearchProps): JSX.Element {
  const { t } = useTranslation();
  const datalistId = useId();
  const [isMissed, setIsMissed] = useState(false);
  const centreOn = (pageId: string): void => {
    setIsMissed(false);
    onCentre(pageId);
  };
  return (
    <div className="min-w-0 flex-1">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const field = event.currentTarget.elements.namedItem(SEARCH_FIELD);
          const text = field instanceof HTMLInputElement ? field.value : '';
          const match = matchSearch(nodes, text, degrees);
          setIsMissed(match === null);
          if (match === null) return;
          centreOn(match);
        }}
      >
        <input
          key={centreTitle}
          name={SEARCH_FIELD}
          type="search"
          list={datalistId}
          defaultValue={centreTitle}
          placeholder={t('graph.around.search')}
          aria-label={t('graph.around.search-label')}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => {
            const exactId = findExactTitle(nodes, event.target.value);
            if (exactId === null || !isSuggestionPick(event.nativeEvent)) return;
            centreOn(exactId);
          }}
          className="w-full min-h-11 px-3 rounded-md border border-line bg-surface text-body text-ink truncate"
        />
        <datalist id={datalistId}>
          {listSearchTitles(nodes, degrees).map((title) => (
            <option key={title} value={title} />
          ))}
        </datalist>
      </form>
      {isMissed ? (
        <p className="m-0 mt-1 text-caption text-ink-muted">{t('graph.around.no-match')}</p>
      ) : null}
    </div>
  );
}
