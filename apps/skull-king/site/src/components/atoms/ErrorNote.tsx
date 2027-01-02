import { useTranslation } from 'react-i18next';
import type { RefusedWrite } from '@site/lib/refused-write.core';
import { type ErrorTranslationKey, selectErrorKey } from '@site/lib/translation-keys.core';

export interface ErrorNoteProps {
  readonly code: string | null;
  readonly refused?: RefusedWrite | null;
  readonly selectKey?: (code: string) => ErrorTranslationKey;
}

// @FollowsBlueprint atom-message-from-a-code
export function ErrorNote({ code, refused = null, selectKey = selectErrorKey }: ErrorNoteProps) {
  const { t } = useTranslation();
  if (code === null) return null;
  const write =
    refused === null ? '' : t(refused.key, { name: refused.name, value: refused.value });
  return (
    <p
      role="alert"
      className="rounded-chip px-3 py-2 text-sm font-semibold short:py-1 short:text-xs bg-surface text-missed"
    >
      {t(selectKey(code), { write })}
    </p>
  );
}
