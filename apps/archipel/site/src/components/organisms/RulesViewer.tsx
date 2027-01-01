import { PageShell } from '@site/components/atoms/PageShell';
import { IconButton } from '@site/components/molecules/IconButton';
import { useEscapeKey } from '@site/lib/escape-key.hook';
import { openAsModalDialog } from '@borso/shared/modal-dialog/modal-dialog';
import { useTranslation } from 'react-i18next';

interface RulesViewerProps {
  readonly onClose: () => void;
}

const RULE_KEYS = [
  'settings.rules.goal',
  'settings.rules.setup',
  'settings.rules.roll',
  'settings.rules.act',
  'settings.rules.seven',
  'settings.rules.points',
  'settings.rules.rush',
] as const;

// @FollowsBlueprint organism-presentational
export function RulesViewer({ onClose }: RulesViewerProps) {
  const { t } = useTranslation('common');
  useEscapeKey(onClose, 'layer');
  return (
    <dialog
      ref={openAsModalDialog}
      aria-label={t('settings.rules.title')}
      data-over-sea
      className="pt-safe px-safe pinned inset-0 h-full max-h-none w-full max-w-none bg-transparent backdrop:bg-transparent"
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
    >
      <PageShell>
        <div className="flex h-12 shrink-0 items-center gap-2">
          <h1 className="font-display text-title min-w-0 flex-1 truncate leading-8">
            {t('settings.rules.title')}
          </h1>
          <IconButton
            concept="ui.close"
            label={t('settings.rules.close')}
            tone="paper"
            onPress={onClose}
          />
        </div>
        <ol
          data-text-viewer
          // eslint-disable-next-line borso/no-vertical-scroll-container -- the rules of the game, a long text the reader opened on purpose
          className="flex min-h-0 flex-1 list-decimal flex-col gap-3 overflow-y-auto pr-2 pb-2 pl-8 text-base text-pretty"
        >
          {RULE_KEYS.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ol>
      </PageShell>
    </dialog>
  );
}
