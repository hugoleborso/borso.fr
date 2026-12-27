import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { MarkdownHeading } from '../atoms/MarkdownHeading';
import { ScreenFrame } from '../atoms/ScreenFrame';
import { composeClassName } from '../atoms/class-name.utils';
import { LongText } from '../molecules/LongText';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { useBackNavigation } from '../../lib/back-navigation.hook';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';
import { useDeleteCommitment } from '../../lib/queries/commitments.queries';
import { useInAppLinkClick } from '../../lib/in-app-link.hook';
import { renderTitleToSafeHtml } from '../../lib/markdown.utils';
import { readTitleText } from '../../lib/plain-text.core';
import { usePage } from '../../lib/queries/brain.queries';
import { COMMITMENT_LIST_ROUTE, normalisePagePath, selectPageName } from '../../lib/wikilinks.core';
import { CommitmentWithSources } from './CommitmentWithSources';

export interface CommitmentDetailProps {
  readonly path: string;
}

// @FollowsBlueprint organism-mutation-panel
export function CommitmentDetail({ path }: CommitmentDetailProps): JSX.Element {
  const { t } = useTranslation();
  const goBack = useBackNavigation(COMMITMENT_LIST_ROUTE);
  const deleteCommitment = useDeleteCommitment();
  const [isConfirming, setIsConfirming] = useState(false);
  const page = usePage(normalisePagePath(path));
  const onLinkClick = useInAppLinkClick();
  // eslint-disable-next-line borso/no-default-on-unread-data -- the name of the file is the title of a page that has none
  const title = page.data?.title ?? selectPageName(path);
  const pageTitles = page.data?.pageTitles;
  const titleText = readTitleText(title, pageTitles);
  const press = usePressGesture({
    onLongPress: () => {
      openActionSheet({
        title: titleText,
        subject: { kind: 'commitment', path },
      });
    },
  });
  return (
    <ScreenFrame className="gap-3 pt-2 pb-3 short:gap-2 short:pt-0">
      <div
        {...press.handlers}
        className={composeClassName('flex items-center gap-1 -ml-3', PRESSABLE_CLASS_NAME)}
      >
        <Button variant="quiet" size="icon" aria-label={t('brain.page.back')} onClick={goBack}>
          <Icon name="back" size={22} />
        </Button>
        <div className="flex flex-col min-w-0 flex-1 max-h-18">
          <LongText
            title={titleText}
            titleLine={
              <MarkdownHeading
                html={renderTitleToSafeHtml(title, pageTitles)}
                onClick={onLinkClick}
              />
            }
          />
        </div>
      </div>
      <CommitmentWithSources path={path} ownTitles={pageTitles} isTitleAbove />
      <div className="flex items-center gap-2 shrink-0 min-h-11 px-1">
        {isConfirming ? (
          <>
            <p className="m-0 min-w-0 flex-1 text-caption text-ink-muted">
              {t('commitments.delete.question')}
            </p>
            <Button
              variant="danger"
              onClick={() => {
                deleteCommitment.mutate({ path });
                goBack();
              }}
            >
              {t('commitments.delete.confirm')}
            </Button>
            <Button variant="quiet" className="px-2" onClick={() => setIsConfirming(false)}>
              {t('common.cancel')}
            </Button>
          </>
        ) : (
          <Button variant="quiet" className="text-danger" onClick={() => setIsConfirming(true)}>
            <Icon name="remove" size={18} />
            {t('commitments.delete.ask')}
          </Button>
        )}
      </div>
    </ScreenFrame>
  );
}
