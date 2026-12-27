import type { ReactNode } from 'react';
import { hasExtremeName, isExtremeName, selectTitleSize } from '../../lib/title-size.utils';
import { composeClassName } from '../atoms/class-name.utils';
import { FoldOnPhone } from '../atoms/FoldOnPhone';
import { PageTitle } from '../atoms/PageTitle';
import { Overline } from '../atoms/Overline';
import { BackLink } from './BackLink';
import { PinnedHeader } from './PinnedHeader';

export interface PageHeaderBack {
  readonly to: string;
  readonly label: string;
}

export interface PageHeaderProps {
  crumb?: ReactNode;
  back?: PageHeaderBack;
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  inline?: ReactNode;
  leading?: ReactNode;
  children?: ReactNode;
  className?: string;
  isTightOnLowPhone?: boolean;
  isFoldedOnPhone?: boolean | undefined;
  isBackBesideCover?: boolean;
}

const ONE_LINE_CLASS = {
  header:
    'low-phone-with-strip:flex low-phone-with-strip:flex-wrap low-phone-with-strip:items-baseline low-phone-with-strip:gap-x-1',
  group: 'low-phone-with-strip:contents',
  title: 'low-phone-with-strip:flex-auto',
} as const;
const BESIDE_COVER_CLASS = {
  header:
    'low-phone-with-strip:flex low-phone-with-strip:flex-wrap low-phone-with-strip:items-center low-phone-with-strip:gap-x-1 low-phone-with-strip:pt-[calc(0.25rem+var(--top-inset))]',
  group: 'low-phone-with-strip:min-w-0 low-phone-with-strip:flex-[1_1_10rem]',
  children: 'low-phone-with-strip:order-1 low-phone-with-strip:basis-full',
} as const;
const GLIDE_CLASS = 'transition-[margin] duration-200 motion-reduce:transition-none';
const SUBTITLE_LINE_CLASS = 'low-phone-with-strip:order-1 low-phone-with-strip:basis-full';
const BACK_LINE_CLASS =
  'low-phone-with-strip:self-baseline low-phone-with-strip:min-w-0 low-phone-with-strip:max-w-max low-phone-with-strip:flex-[999_1_10rem]';
const FOLDED_BACK_LINE_CLASS =
  'upright-phone:whitespace-nowrap upright-phone:low-phone-with-strip:-ml-1 upright-phone:low-phone-with-strip:flex-[0_0_0rem]';
const TIGHT_WITH_STRIP_CLASS = 'low-phone-with-strip:pt-(--top-inset) low-phone-with-strip:pb-1';

// @FollowsBlueprint molecule-presentational
export function PageHeader({
  crumb,
  back,
  title,
  subtitle,
  actions,
  inline,
  leading,
  children,
  className,
  isTightOnLowPhone = false,
  isFoldedOnPhone,
  isBackBesideCover = false,
}: PageHeaderProps): JSX.Element {
  const isOnBackLine =
    back !== undefined &&
    leading === undefined &&
    inline === undefined &&
    selectTitleSize(title) === 'regular';
  const placeWithoutCover = isOnBackLine ? 'titleLine' : 'page';
  const backPlace = isBackBesideCover ? 'besideCover' : placeWithoutCover;
  const glideClass = isFoldedOnPhone === undefined ? undefined : GLIDE_CLASS;
  const isTitleOnOneLine = subtitle !== undefined && leading === undefined && isExtremeName(title);
  const isSubtitleCut = typeof subtitle === 'string' && hasExtremeName(subtitle);
  return (
    <PinnedHeader
      className={composeClassName(
        isTightOnLowPhone && 'low-phone:pt-(--top-inset) low-phone:pb-1',
        TIGHT_WITH_STRIP_CLASS,
        isOnBackLine && ONE_LINE_CLASS.header,
        isBackBesideCover && BESIDE_COVER_CLASS.header,
        isOnBackLine && isFoldedOnPhone === true && 'upright-phone:items-center!',
        className,
      )}
    >
      {back === undefined ? null : (
        <FoldOnPhone
          isFolded={isFoldedOnPhone}
          className={composeClassName(
            isOnBackLine && BACK_LINE_CLASS,
            isOnBackLine && isFoldedOnPhone === true && FOLDED_BACK_LINE_CLASS,
          )}
        >
          <BackLink to={back.to} label={back.label} place={backPlace} />
        </FoldOnPhone>
      )}
      {crumb !== undefined && crumb !== null && (
        <Overline className="mb-2 hidden sm:block">
          <span
            title={typeof crumb === 'string' ? crumb : undefined}
            className={composeClassName(
              'block',
              typeof crumb === 'string' && hasExtremeName(crumb) && 'line-clamp-1',
            )}
          >
            {crumb}
          </span>
        </Overline>
      )}
      <div
        className={composeClassName(
          'flex flex-wrap items-start justify-between gap-x-3 gap-y-2',
          isTightOnLowPhone && 'low-phone:gap-y-1',
          isOnBackLine && ONE_LINE_CLASS.group,
          back !== undefined && !isOnBackLine && !isBackBesideCover && 'low-phone-with-strip:-mt-2',
          isBackBesideCover && BESIDE_COVER_CLASS.group,
          glideClass,
          isFoldedOnPhone === true && 'upright-phone:mt-0! upright-phone:items-center',
        )}
      >
        <div
          className={composeClassName(
            'flex min-w-0 flex-1 basis-40 items-start gap-3',
            inline !== undefined && 'items-center sm:gap-6',
            isOnBackLine && ONE_LINE_CLASS.group,
          )}
        >
          {leading}
          <div
            className={composeClassName(
              'min-w-0',
              inline === undefined ? 'flex-1' : 'shrink-0',
              isOnBackLine && ONE_LINE_CLASS.group,
            )}
          >
            <PageTitle
              title={title}
              className={composeClassName(
                'sm:mb-1',
                isOnBackLine && ONE_LINE_CLASS.title,
                isTitleOnOneLine && 'low-phone-with-strip:line-clamp-1',
                isFoldedOnPhone === true && 'upright-phone:line-clamp-1! upright-phone:mb-0',
              )}
              isSmallerOnLowPhone={isTightOnLowPhone}
            />
            {subtitle !== undefined && subtitle !== null && (
              <FoldOnPhone
                isFolded={isFoldedOnPhone}
                className={isOnBackLine ? SUBTITLE_LINE_CLASS : undefined}
              >
                <div
                  title={typeof subtitle === 'string' ? subtitle : undefined}
                  className={composeClassName(
                    'text-meta text-ink-soft',
                    isSubtitleCut && 'low-phone:line-clamp-2',
                    isSubtitleCut && isTitleOnOneLine && 'low-phone-with-strip:line-clamp-1',
                    isOnBackLine && SUBTITLE_LINE_CLASS,
                  )}
                >
                  {subtitle}
                </div>
              </FoldOnPhone>
            )}
          </div>
          {inline === undefined ? null : (
            <div className="min-w-0 flex-1 sm:max-w-[380px]">{inline}</div>
          )}
        </div>
        {actions !== undefined && actions !== null && (
          <div
            data-page-header-actions
            className={composeClassName(
              'flex max-w-full shrink-0 flex-wrap items-center gap-2',
              isOnBackLine && 'low-phone-with-strip:ml-auto low-phone-with-strip:self-center',
            )}
          >
            {actions}
          </div>
        )}
      </div>
      {children === undefined ? null : (
        <div
          data-page-header-children
          className={composeClassName(
            'mt-2 sm:mt-3',
            glideClass,
            isFoldedOnPhone === true && 'upright-phone:mt-0!',
            isTightOnLowPhone && 'low-phone:mt-1',
            'low-phone-with-strip:mt-0',
            isOnBackLine && 'low-phone-with-strip:order-2 low-phone-with-strip:basis-full',
            isBackBesideCover && BESIDE_COVER_CLASS.children,
          )}
        >
          {children}
        </div>
      )}
    </PinnedHeader>
  );
}
