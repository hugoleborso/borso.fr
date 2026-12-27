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
}

// @FollowsBlueprint organism-presentational
export function SetupPanel({ currentEdition, locale, now }: SetupPanelProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<'current' | 'new'>('current');
  const [failure, setFailure] = useState<AdminErrorMessage | null>(null);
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
          selected={view}
          onSelect={setView}
        />
      </Show>
      <Show when={isCurrentShown}>
        {listPresent(selectEditableEdition(currentEdition)).map((edition) => (
          <EditionEditForm
            key={edition.slug}
            edition={edition}
            failure={failure}
            onFailureChange={setFailure}
          />
        ))}
        {listPresent(selectStartedEdition(currentEdition)).map((edition) => (
          <StartedEditionCard
            key={edition.slug}
            edition={edition}
            locale={locale}
            failure={failure}
            onFailureChange={setFailure}
          />
        ))}
      </Show>
      <Show when={!isCurrentShown}>
        <CreateEditionForm
          currentEdition={currentEdition}
          titleKey={selectCreateFormTitleKey(currentEdition)}
          now={now}
        />
      </Show>
    </>
  );
}
