import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import type { PunchMode } from './punch-panel.core';

const MODE_BUTTON_CLASS =
  'min-h-11 font-mono text-[12px] font-semibold uppercase tracking-[0.08em] transition-colors';

const MODE_BUTTON_CLASS_BY_STATE = {
  on: 'bg-ink text-paper',
  off: 'bg-bg-elev text-ink',
} as const;

const PUNCH_MODES: readonly PunchMode[] = ['grid', 'keypad'];

const MODE_LABEL_KEY = {
  grid: 'admin.punch.mode-grid',
  keypad: 'admin.punch.mode-keypad',
} as const satisfies Readonly<Record<PunchMode, string>>;

interface PunchModeSwitchProps {
  readonly mode: PunchMode;
  readonly onModeChange: (mode: PunchMode) => void;
}

// @FollowsBlueprint organism-presentational
export function PunchModeSwitch({ mode, onModeChange }: PunchModeSwitchProps) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 border-2 border-ink">
      {PUNCH_MODES.map((candidate) => (
        <button
          type="button"
          key={candidate}
          aria-pressed={mode === candidate}
          className={clsx(
            MODE_BUTTON_CLASS,
            MODE_BUTTON_CLASS_BY_STATE[mode === candidate ? 'on' : 'off'],
          )}
          onClick={() => {
            onModeChange(candidate);
          }}
        >
          {t(MODE_LABEL_KEY[candidate])}
        </button>
      ))}
    </div>
  );
}
