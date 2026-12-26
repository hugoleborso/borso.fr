/** @Feature boards */

import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import { isKindAvailable, KIND_CHOICES } from './component-editor.core';
import type { ComponentKind } from './component-wishes.core';

interface KindChoiceProps {
  readonly picked: ComponentKind | null;
  readonly room: number;
  readonly onPick: (kind: ComponentKind) => void;
}

// @FollowsBlueprint organism-presentational
export function KindChoice({ picked, room, onPick }: KindChoiceProps) {
  const { t } = useTranslation();
  return (
    <ul className="grid shrink-0 grid-cols-3 gap-1.5">
      {KIND_CHOICES.map(({ kind, icon, labelKey }) => (
        <li key={kind} className="flex">
          <button
            type="button"
            aria-pressed={picked === null ? undefined : picked === kind}
            disabled={!isKindAvailable(kind, room)}
            onClick={() => {
              onPick(kind);
            }}
            className={clsx(
              'flex min-h-(--kind-height) flex-1 flex-col items-center justify-center gap-0.5 text-sm font-bold transition-colors focus-visible:-outline-offset-3 disabled:cursor-not-allowed disabled:opacity-40 lg:min-h-18',
              picked === kind ? 'bg-ink text-paper' : 'bg-sunk text-ink enabled:hover:bg-line',
            )}
          >
            <Icon name={icon} />
            {t(labelKey)}
          </button>
        </li>
      ))}
    </ul>
  );
}
