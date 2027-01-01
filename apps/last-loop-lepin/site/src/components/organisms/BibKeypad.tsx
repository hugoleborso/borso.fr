import clsx from 'clsx';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import type { RunnerDto } from '../../lib/race.types';
import {
  type BibKeypadKey,
  type BibKeypadKeyKind,
  type BibKeypadState,
  EMPTY_BIB_KEYPAD,
  describeBibKeypad,
  isKeypadPacked,
  pressBibKey,
  selectKeypadAriaLabelKey,
  type TypedBibOutcome,
} from './bib-keypad.core';
import { isPunchKeyHeld, type MarkPlace } from './being-marked.core';
import { useIsBeingMarked } from './being-marked.hook';
import type { PunchTileView } from './punch-panel.core';

const KEY_CLASS =
  'min-h-11 border-2 border-ink bg-bg-elev font-display type-30 text-ink active:scale-[0.97] disabled:opacity-50';

const FUNCTION_KEY_CLASS = 'bg-bg-elev-2';

const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'leading-tight short:font-display short:text-[16px]',
  long: 'text-[11px] leading-tight short:font-display',
};

const OUTCOME_LOOK = {
  'nothing-typed': null,
  unknown: { labelKey: 'admin.punch.keypad.unknown-bib', className: 'text-ink-3' },
  'already-punched': { labelKey: 'admin.punch.keypad.already-punched', className: 'text-accent' },
  'to-punch': { labelKey: 'admin.punch.keypad.to-punch', className: 'text-forest' },
} as const satisfies Record<TypedBibOutcome, unknown>;

interface KeypadKeyView {
  readonly label: string;
  readonly ariaKey: BibKeypadKeyKind;
  readonly key: BibKeypadKey;
}

const DIGIT_KEYS: readonly KeypadKeyView[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(
  (digit) => ({ label: digit, ariaKey: 'digit', key: { type: 'digit', digit } }),
);

const BOTTOM_ROW_KEYS: readonly KeypadKeyView[] = [
  { label: 'R', ariaKey: 'relay', key: { type: 'relay' } },
  { label: '0', ariaKey: 'digit', key: { type: 'digit', digit: '0' } },
  { label: '⌫', ariaKey: 'delete', key: { type: 'delete' } },
];

const KEYPAD_KEYS: readonly KeypadKeyView[] = [...DIGIT_KEYS, ...BOTTOM_ROW_KEYS];

interface BibKeypadProps {
  readonly tiles: readonly PunchTileView[];
  readonly place: MarkPlace;
  readonly isTight: boolean;
  readonly onPunch: (runner: RunnerDto) => void;
  readonly lastMark: ReactNode;
}

// @FollowsBlueprint organism-state-machine
export function BibKeypad({ tiles, place, isTight, onPunch, lastMark }: BibKeypadProps) {
  const { t } = useTranslation();
  const [keypad, setKeypad] = useState<BibKeypadState>(EMPTY_BIB_KEYPAD);
  const { typed, runner, outcome, canPunch } = describeBibKeypad(tiles, keypad);
  const isBeingMarked = useIsBeingMarked(place, runner?.slug ?? null);
  const outcomeLook = OUTCOME_LOOK[outcome];
  const isPacked = isKeypadPacked(tiles, isTight);
  const shownName = runner?.displayName ?? t('common.empty-value');

  function press(key: BibKeypadKey): void {
    setKeypad((current) => pressBibKey(current, key));
  }

  function punchTypedBib(): void {
    if (runner === null) return;
    onPunch(runner);
    setKeypad(EMPTY_BIB_KEYPAD);
  }

  return (
    <div
      className={clsx(
        'flex min-h-0 flex-1 flex-col gap-1.5',
        isPacked ? 'short:gap-0' : 'short:gap-1 short:pb-1',
      )}
    >
      <div className="flex shrink-0 items-stretch border-2 border-ink">
        <div
          className={clsx(
            'flex flex-none items-center gap-3 px-4 py-1 short:gap-1 short:px-2 sm:flex-1',
            isPacked && 'short:py-0',
          )}
        >
          <span className="font-mono text-[11px] tracking-[0.12em] text-ink-3">#</span>
          <span
            className={clsx(
              'min-w-20 short:min-w-14 font-display type-40 leading-none tabular-nums text-ink',
              isPacked ? 'short:type-24' : 'short:type-32',
            )}
          >
            {typed === '' ? t('common.empty-value') : typed}
          </span>
        </div>
        <div
          className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 short:gap-0 border-l-2 border-dashed border-ink bg-sky px-2 py-0.5 text-center"
          aria-live="polite"
        >
          <span
            className={clsx(
              'max-w-full break-words font-semibold text-ink',
              NAME_CLASS_BY_SIZE[selectNameSize(shownName)],
            )}
          >
            {shownName}
          </span>
          {outcomeLook === null ? null : (
            <span
              className={clsx('font-mono text-[11px] tracking-[0.08em]', outcomeLook.className)}
            >
              {t(outcomeLook.labelKey)}
            </span>
          )}
        </div>
      </div>
      <div
        className={clsx(
          'grid min-h-[188px] max-h-80 flex-1 grid-cols-3 grid-rows-4 gap-1 with-offer:short:min-h-44 with-offer:short:gap-y-0',
          isPacked ? 'short:min-h-44 short:gap-y-0' : 'short:gap-y-0.5',
        )}
      >
        {KEYPAD_KEYS.map((view) => (
          <button
            type="button"
            key={view.label}
            className={clsx(KEY_CLASS, view.ariaKey !== 'digit' && FUNCTION_KEY_CLASS)}
            aria-label={t(selectKeypadAriaLabelKey(view.ariaKey), { digit: view.label })}
            aria-pressed={view.ariaKey === 'relay' ? keypad.isRelay : undefined}
            onClick={() => {
              press(view.key);
            }}
          >
            {view.label}
          </button>
        ))}
      </div>
      <div className="flex shrink-0 gap-1.5">
        <button
          type="button"
          className="min-h-12 with-offer:short:min-h-11 flex-[2] border-2 border-ink bg-accent font-display type-26 uppercase tracking-[0.06em] text-accent-ink disabled:opacity-50"
          disabled={isPunchKeyHeld({ canPunch, isBeingMarked })}
          onClick={punchTypedBib}
        >
          {t('admin.punch.keypad.punch-action')}
        </button>
        {lastMark}
      </div>
    </div>
  );
}
