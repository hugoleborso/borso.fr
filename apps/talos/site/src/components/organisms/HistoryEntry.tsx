import type { PageTitles } from '@domain/markdown-page.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { composeClassName } from '../atoms/class-name.utils';
import { MarkdownContent } from '../atoms/MarkdownContent';
import { ScreenFrame } from '../atoms/ScreenFrame';
import { ViewerText } from '../atoms/ViewerText';
import { BackLink } from '../molecules/BackLink';
import { EmptyState } from '../molecules/EmptyState';
import { LongText } from '../molecules/LongText';
import { QueryState } from '../molecules/QueryState';
import { type ActionSheetContent, openActionSheet } from '../../lib/action-sheet.hook';
import { useInAppLinkClick } from '../../lib/in-app-link.hook';
import { renderMarkdownToSafeHtml } from '../../lib/markdown.utils';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';
import { selectHistoryEntryDisplay } from './history-board.core';

export interface HistoryEntryState {
  readonly heading: string;
  readonly markdown: string | undefined;
  readonly pageTitles: PageTitles | undefined;
  readonly isPending: boolean;
  readonly error: Error | null;
  readonly refetch: () => void;
  readonly sheet: ActionSheetContent;
  readonly backTo: string;
}

export interface HistoryEntryProps {
  readonly entry: HistoryEntryState;
}

// @FollowsBlueprint organism-presentational
export function HistoryEntry({ entry }: HistoryEntryProps): JSX.Element {
  const { t } = useTranslation();
  const onLinkClick = useInAppLinkClick();
  const press = usePressGesture({ onLongPress: () => openActionSheet(entry.sheet) });
  const display = selectHistoryEntryDisplay(entry.markdown, entry.error);
  return (
    <ScreenFrame>
      <BackLink to={entry.backTo} label={t('common.back')} />
      <ViewerText>
        <div className="flex flex-col mt-1 mb-4 max-h-30">
          <LongText
            title={entry.heading}
            titleLine={
              <h1
                {...press.handlers}
                className={composeClassName(
                  'm-0 font-display text-display text-ink first-letter:uppercase wrap-anywhere',
                  PRESSABLE_CLASS_NAME,
                )}
              >
                {entry.heading}
              </h1>
            }
          />
        </div>
        {display.isMissing ? <EmptyState icon="activity" label={t('history.not-found')} /> : null}
        {display.isWaiting ? (
          <QueryState isPending={entry.isPending} onRetry={entry.refetch} />
        ) : null}
        {entry.markdown === undefined ? null : (
          <div className="pb-4">
            <MarkdownContent
              html={renderMarkdownToSafeHtml(entry.markdown, entry.pageTitles)}
              onClick={onLinkClick}
            />
          </div>
        )}
      </ViewerText>
    </ScreenFrame>
  );
}
