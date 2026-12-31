import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { buttonVariants } from '../atoms/button.variants';
import { Icon } from '../atoms/Icon';
import { closeActionSheet, useShownActionSheet } from '../../lib/action-sheet.hook';
import { detectClaudeCodeOpener } from '../../lib/claude-code-opener.adapter';
import { markAsDialogInitialFocus, openAsModalDialog } from '../../lib/modal-dialog.adapter';
import {
  buildEnvironmentAddress,
  composeTalosPrompt,
  selectClaudeCodeLinkTarget,
} from '../../lib/claude-code-address.core';
import { selectSubjectReference } from '../../lib/discussion-subject.core';
import { useCopyPromptOnLaunch } from '../../lib/prompt-copy.hook';
import { useClaudeCodeTarget } from '../../lib/queries/messages.queries';
import {
  composeDiscussionText,
  isSheetDiscussable,
  selectSubjectPhraseKey,
} from './action-sheet.core';

const SHEET_ROW_CLASS_NAME = 'w-full justify-start min-h-13 px-4 text-body';

const DIALOG_CLASS_NAME =
  // eslint-disable-next-line borso/no-vertical-scroll-container -- a menu taller than a phone held sideways scrolls, or its first rows are lost above the screen.
  'pinned inset-0 m-0 p-0 w-full max-w-none h-dvh max-h-none open:flex flex-col overflow-y-auto bg-transparent text-ink backdrop:bg-transparent';

const PANEL_CLASS_NAME =
  'relative shrink-0 mt-auto max-w-[560px] w-full mx-auto rounded-t-lg bg-surface-raised shadow-2 px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]';

// @FollowsBlueprint organism-query-owning
export function ActionSheet(): JSX.Element | null {
  const { t } = useTranslation();
  const sheet = useShownActionSheet();
  const target = useClaudeCodeTarget();
  const copyPrompt = useCopyPromptOnLaunch();
  const opener = detectClaudeCodeOpener();
  if (sheet === null) return null;
  const file = selectSubjectReference(sheet.subject);
  const isDiscussable = isSheetDiscussable(sheet);
  const prompt = composeTalosPrompt(
    t('discuss.preamble'),
    composeDiscussionText(
      t('discuss.context', {
        subject: t(selectSubjectPhraseKey(sheet.subject.kind)),
        title: sheet.title,
        file,
      }),
      sheet.request,
    ),
  );
  return (
    <dialog
      ref={openAsModalDialog}
      aria-label={sheet.title}
      className={DIALOG_CLASS_NAME}
      onCancel={(event) => {
        event.preventDefault();
        closeActionSheet();
      }}
    >
      <button
        type="button"
        aria-label={t('toast.close')}
        className="pinned inset-0 w-full h-full bg-scrim border-0 cursor-default"
        onClick={closeActionSheet}
      />
      <div className={PANEL_CLASS_NAME}>
        <span className="block w-10 h-1 mx-auto mb-3 rounded-full bg-line-strong" />
        <div className="px-1 pb-3 border-b border-line">
          <p className="m-0 text-heading text-ink line-clamp-2">{sheet.title}</p>
          <p className="m-0 mt-0.5 font-mono text-mono-sm text-ink-muted truncate">{file}</p>
          {sheet.details === undefined ? null : (
            <ul className="m-0 mt-2 p-0 list-none flex flex-wrap gap-1.5">
              {sheet.details.map((detail) => (
                <li
                  key={detail}
                  className="px-2 py-0.5 rounded-sm bg-danger-soft text-danger text-label"
                >
                  {detail}
                </li>
              ))}
            </ul>
          )}
        </div>
        <ul className="m-0 mt-2 p-0 list-none flex flex-col gap-1">
          {isDiscussable ? (
            <li>
              <a
                href={buildEnvironmentAddress(target.data, 'talos', prompt, opener)}
                target={selectClaudeCodeLinkTarget(opener)}
                rel="noopener"
                aria-disabled={target.data === undefined}
                ref={markAsDialogInitialFocus}
                onClick={() => {
                  copyPrompt(prompt);
                  closeActionSheet();
                }}
                className={buttonVariants({ variant: 'primary', className: SHEET_ROW_CLASS_NAME })}
              >
                <Icon name="discuss" size={20} />
                {t('discuss.open')}
              </a>
            </li>
          ) : null}
          {(sheet.actions ?? []).map((action) => (
            <li key={action.labelKey}>
              <button
                type="button"
                onClick={() => {
                  closeActionSheet();
                  action.onSelect();
                }}
                className={buttonVariants({ variant: 'quiet', className: SHEET_ROW_CLASS_NAME })}
              >
                <Icon name={action.icon} size={20} />
                {t(action.labelKey)}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
