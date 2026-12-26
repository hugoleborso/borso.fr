/** @Feature boards */

import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { createElement, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { composeCourseKey } from '../../lib/board-data/board-slider.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { ConfirmSheet } from '../molecules/ConfirmSheet';
import { NameHeader } from '../molecules/NameHeader';
import { type EditorTab, listEditorTabs, selectShownTab } from './component-editor.core';
import type { ComponentPanelProps } from './component-panel.types';
import { ComponentDataPanel } from './ComponentDataPanel';
import { ComponentFiltersPanel } from './ComponentFiltersPanel';
import { ComponentPreview } from './ComponentPreview';
import { ComponentSliderPanel } from './ComponentSliderPanel';
import { ComponentTypePanel } from './ComponentTypePanel';

const PANEL_BY_TAB: Readonly<Record<EditorTab, (props: ComponentPanelProps) => ReactNode>> = {
  kind: ComponentTypePanel,
  data: ComponentDataPanel,
  filters: ComponentFiltersPanel,
  slider: ComponentSliderPanel,
};

interface ComponentEditorProps extends ComponentPanelProps {
  readonly saveFailure: ReactNode;
  readonly onRemove: () => void;
  readonly onBack: () => void;
}

// @FollowsBlueprint organism-table-dispatch
export function ComponentEditor({ saveFailure, onRemove, onBack, ...panel }: ComponentEditorProps) {
  const { t } = useTranslation();
  const { component, data, onChange } = panel;
  const { nameComponent } = useBoardWording(data);
  const [pickedTab, setPickedTab] = useState<EditorTab>('data');
  const [isRemoving, setIsRemoving] = useState(false);
  const shownTab = selectShownTab(pickedTab, component);
  const automaticTitle = nameComponent({ ...component, title: '' });
  return (
    <>
      <div className="flex shrink-0 flex-col low-sideways:mr-[min(22rem,56.5%)]">
        <NameHeader
          label={t('boards.component-title')}
          value={component.title}
          placeholder={automaticTitle === '' ? t('boards.component-title') : automaticTitle}
          maxLength={INPUT_BOUNDS.componentTitleLength.maximum}
          onType={(title) => {
            onChange({ title });
          }}
          onBack={onBack}
        >
          <Button
            variant="bare"
            size="icon"
            aria-label={t('boards.remove-component')}
            title={t('boards.remove-component')}
            onClick={() => {
              setIsRemoving(true);
            }}
          >
            <Icon name="remove" />
          </Button>
        </NameHeader>
      </div>
      <div className="flex min-h-0 flex-1 basis-0 flex-col sideways:flex-row lg:flex-row lg:gap-2.5">
        <div className="flex min-h-0 min-w-0 flex-1 basis-0 flex-col">
          {saveFailure}
          <div className="flex min-h-0 flex-1 basis-0 justify-center px-2.5 pb-2.5 lg:p-0">
            <ComponentPreview key={composeCourseKey(component)} component={component} data={data} />
          </div>
        </div>
        <div className="flex h-(--settings-height) shrink-0 flex-col bg-paper sideways:h-auto low-sideways:-mt-12 sideways:w-[min(22rem,56.5%)] lg:h-auto lg:w-104">
          <SegmentedChoice
            variant="tabs"
            legend={t('boards.settings')}
            options={listEditorTabs(component).map(({ tab, labelKey, filterCount }) => ({
              value: tab,
              label: t(labelKey, { count: filterCount }),
            }))}
            value={shownTab}
            onChange={setPickedTab}
          />
          <div className="flex min-h-0 flex-1 flex-col gap-2 px-4 py-3 sideways:gap-1.5 sideways:py-1">
            {createElement(PANEL_BY_TAB[shownTab], panel)}
          </div>
        </div>
      </div>
      {isRemoving ? (
        <ConfirmSheet
          question={t('boards.remove-question')}
          icon="remove"
          action={t('boards.remove')}
          onConfirm={onRemove}
          onClose={() => {
            setIsRemoving(false);
          }}
        />
      ) : null}
    </>
  );
}
