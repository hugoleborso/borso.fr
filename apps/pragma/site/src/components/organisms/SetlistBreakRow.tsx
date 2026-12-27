/** @Feature setlists */

import { SETLIST_BREAK_LABEL_MAX_LENGTH } from '@domain/input-limits.core';
import { type JSX, type KeyboardEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import { Menu } from '../molecules/Menu';
import {
  isSubmitKey,
  selectChangedLabel,
  takeBackSentLabel,
  type TypedLabel,
} from './setlist-breaks.core';

export interface SetlistBreakRowProps {
  readonly label: string;
  readonly onRename: (label: string, labelSeen: string, onRefused: () => void) => void;
  readonly onRemove: () => void;
}

function blurOnEnter(event: KeyboardEvent<HTMLInputElement>): void {
  const isSubmit = isSubmitKey(event.key);
  if (isSubmit) event.currentTarget.blur();
}

// @FollowsBlueprint organism-presentational
export function SetlistBreakRow({ label, onRename, onRemove }: SetlistBreakRowProps): JSX.Element {
  const { t } = useTranslation();
  const [typed, setTyped] = useState<TypedLabel | null>(null);
  const saveTyped = (): void => {
    if (typed === null) return;
    setTyped(null);
    const { text, seen } = typed;
    const changedLabel = selectChangedLabel(text, seen);
    if (changedLabel === null) return;
    onRename(changedLabel, seen, () =>
      setTyped((current) => takeBackSentLabel(current, changedLabel, seen)),
    );
  };
  return (
    <li
      data-setlist-break
      className="flex min-h-11 items-center gap-2 border-b border-dashed border-rule-strong bg-sunk py-1"
    >
      <span className="flex w-5 shrink-0 justify-end text-ink-soft">
        <Icon name="pause" />
      </span>
      <input
        value={typed?.text ?? label}
        aria-label={t('setlist.break.label')}
        placeholder={t('setlist.break.placeholder')}
        maxLength={SETLIST_BREAK_LABEL_MAX_LENGTH}
        enterKeyHint="done"
        onKeyDown={blurOnEnter}
        onChange={({ target }) =>
          setTyped((earlier) => ({ text: target.value, seen: earlier?.seen ?? label }))
        }
        onBlur={saveTyped}
        className="min-h-11 min-w-0 flex-1 rounded-md bg-transparent px-1 font-display text-body text-ink uppercase tracking-wide outline-none placeholder:text-ink-soft focus:bg-raised"
      />
      <Menu
        label={t('setlist.break.actions')}
        items={[
          {
            label: t('setlist.break.remove'),
            icon: 'trash',
            tone: 'danger',
            onSelect: onRemove,
          },
        ]}
      />
    </li>
  );
}
