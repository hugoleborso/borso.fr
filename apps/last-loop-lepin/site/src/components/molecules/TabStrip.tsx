import { useTranslation } from 'react-i18next';
import { Show } from '../atoms/Show';
import { TabButton } from '../atoms/TabButton';

export interface TabStripOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
  readonly isIncomplete?: boolean;
}

interface TabStripProps<Value extends string> {
  readonly idPrefix: string;
  readonly label: string;
  readonly options: readonly TabStripOption<Value>[];
  readonly selected: Value;
  readonly onSelect: (value: Value) => void;
}

// @FollowsBlueprint molecule-presentational
export function TabStrip<Value extends string>({
  idPrefix,
  label,
  options,
  selected,
  onSelect,
}: TabStripProps<Value>) {
  const { t } = useTranslation();
  return (
    <div
      role="tablist"
      aria-label={label}
      className="grid shrink-0 auto-cols-fr grid-flow-col border-2 border-ink"
    >
      {options.map((option) => (
        <TabButton
          key={option.value}
          id={`${idPrefix}-tab-${option.value}`}
          panelId={`${idPrefix}-panel-${option.value}`}
          isSelected={option.value === selected}
          onSelect={() => {
            onSelect(option.value);
          }}
        >
          {option.label}
          <Show when={option.isIncomplete ?? false}>
            <span
              role="img"
              aria-label={t('common.to-complete')}
              className="ml-1.5 inline-block h-2 w-2 rounded-full bg-rust"
            />
          </Show>
        </TabButton>
      ))}
    </div>
  );
}
