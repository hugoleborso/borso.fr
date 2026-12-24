/** @Feature songs */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SetlistsLine } from '../../routes/catalog/song-page.core';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { ScrollList } from '../atoms/ScrollList';
import { Sheet } from './Sheet';

export interface SongSetlistsLineProps {
  readonly line: SetlistsLine;
}

// @FollowsBlueprint molecule-local-state
export function SongSetlistsLine({ line }: SongSetlistsLineProps): JSX.Element {
  const { t } = useTranslation();
  const [isListOpen, setIsListOpen] = useState(false);
  if (line.kind === 'written') {
    return (
      <p className="m-0 flex min-w-0 items-center gap-2 text-meta wrap-anywhere text-ink-soft">
        <Icon name="setlist" size="sm" />
        {t(line.messageKey, { names: line.names })}
      </p>
    );
  }
  return (
    <>
      <Button
        variant="quiet"
        icon="setlist"
        className="-ml-4.5"
        onClick={() => setIsListOpen(true)}
      >
        {t('catalog.inManySetlists', { count: line.setlists.length })}
      </Button>
      {isListOpen ? (
        <Sheet
          title={t('nav.setlists')}
          label={t('nav.setlists')}
          onClose={() => setIsListOpen(false)}
        >
          <ScrollList className="flex flex-col">
            {line.setlists.map((setlist) => (
              <li key={setlist.id} className="border-b border-rule py-3 text-body break-words">
                {setlist.name}
              </li>
            ))}
          </ScrollList>
        </Sheet>
      ) : null}
    </>
  );
}
