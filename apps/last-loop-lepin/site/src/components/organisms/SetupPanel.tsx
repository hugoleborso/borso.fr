import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import type { RaceEditionDto } from '../../lib/race.types';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { Show } from '../atoms/Show';
import { CreateEditionForm } from './CreateEditionForm';
import type { AdminErrorMessage } from './admin-errors.core';
import {
  selectCreateFormTitleKey,
  selectEditableEdition,
  selectStartedEdition,
} from './edition-form.core';
import { EditionEditForm } from './EditionEditForm';
import { StartedEditionCard } from './StartedEditionCard';

interface SetupPanelProps {
  readonly currentEdition: RaceEditionDto | null;
  readonly locale: string;
  readonly now: Date;
  readonly onFailureChange: (failure: AdminErrorMessage | null) => void;
}

// @FollowsBlueprint organism-presentational
export function SetupPanel({ currentEdition, locale, now, onFailureChange }: SetupPanelProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<'current' | 'new' | 'first-created'>('current');
  const isLeftEmpty = currentEdition === null && view === 'current';
  if (isLeftEmpty) setView('new');
  const isFirstCreated = currentEdition !== null && view === 'first-created';
  if (isFirstCreated) setView('current');
  const isCurrentShown = currentEdition !== null && view === 'current';
  return (
    <>
      <Show when={currentEdition !== null}>
        <SegmentedChoice
          label={t('admin.tab.setup')}
          options={[
            { value: 'current', label: t('admin.setup.current-edition-title') },
            { value: 'new', label: t('admin.setup.new-edition-title') },
          ]}
          selected={isCurrentShown ? 'current' : 'new'}
          onSelect={setView}
        />
      </Show>
      <Show when={isCurrentShown}>
        {listPresent(selectEditableEdition(currentEdition)).map((edition) => (
          <EditionEditForm key={edition.slug} edition={edition} onFailureChange={onFailureChange} />
        ))}
        {listPresent(selectStartedEdition(currentEdition)).map((edition) => (
          <StartedEditionCard
            key={edition.slug}
            edition={edition}
            locale={locale}
            onFailureChange={onFailureChange}
          />
        ))}
      </Show>
      <Show when={!isCurrentShown}>
        <CreateEditionForm
          currentEdition={currentEdition}
          titleKey={selectCreateFormTitleKey(currentEdition)}
          now={now}
          onFailureChange={onFailureChange}
          onCreated={() => {
            if (currentEdition === null) setView('first-created');
          }}
        />
      </Show>
    </>
  );
}
