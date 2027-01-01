import { useTranslation } from 'react-i18next';
import type { FormGapKey, FormGaps } from './form-gaps.core';
import { Show } from '../atoms/Show';

const NOTE_CLASS = 'm-0 font-mono text-[11px] short:leading-tight text-ink-2';

interface FormGapsNoteProps {
  readonly id?: string;
  readonly gaps: FormGaps;
}

// @FollowsBlueprint organism-presentational
export function FormGapsNote({ id, gaps }: FormGapsNoteProps) {
  const { t, i18n } = useTranslation();
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const join = (keys: readonly FormGapKey[]) => list.format(keys.map((key) => t(key)));
  return (
    <div id={id} role="status" data-testid="form-gaps" className="flex flex-col gap-1">
      <Show when={gaps.missing.length > 0}>
        <p className={NOTE_CLASS}>{t('form-gap.missing', { fields: join(gaps.missing) })}</p>
      </Show>
      <Show when={gaps.invalid.length > 0}>
        <p className={NOTE_CLASS}>{t('form-gap.invalid', { fields: join(gaps.invalid) })}</p>
      </Show>
    </div>
  );
}
