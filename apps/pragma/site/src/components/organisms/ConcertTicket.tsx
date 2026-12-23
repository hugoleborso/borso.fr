/** @Feature concert-registrations */

import { type JSX, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import type { UpcomingConcert } from '../../lib/queries/concert-registrations.queries';
import {
  buildVenueMapUrl,
  formatTicketDate,
  PRIZE_ICON_GLYPH,
  selectTicketLayout,
  type TicketLayout,
} from '../../routes/concerts/concert-ticket.core';
import { composeClassName } from '../atoms/class-name.utils';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { PreviewImage } from '../atoms/PreviewImage';
import { HorizontalPerforation, VerticalPerforation } from '../atoms/TicketPerforation';
import {
  BREAKPOINT_BELOW_LG,
  useIsMediaQueryMatching,
} from '../molecules/media-query-matching.hook';
import { ReadableText, type ReadableTextFit } from '../molecules/ReadableText';
import { Sheet } from '../molecules/Sheet';

export interface ConcertTicketProps {
  readonly concert: UpcomingConcert;
  readonly actions: ReactNode;
}

interface TicketLook {
  readonly split: TicketSplit;
  readonly ticket: string;
  readonly band: string;
  readonly dayRow: string;
  readonly day: string;
  readonly month: string;
  readonly weekday: string;
  readonly hour: string;
  readonly clock: string;
  readonly venue: string;
  readonly message: string;
}

type TicketSplit = 'md' | 'lg';

const TICKET_CLASS = 'rounded-lg border-2 border-ink bg-raised ticket-split:rounded-sheet';
const DETAILS_CLASS =
  'contents ticket-split:relative ticket-split:flex ticket-split:min-w-0 ticket-split:flex-auto ticket-split:flex-col';
const OPENING_CLASS =
  'rounded-t-lg-inset ticket-split:rounded-tr-none ticket-split:rounded-l-sheet-inset';
const MONTHS_CLASS = 'flex flex-col gap-1 uppercase tracking-[0.12em]';
const VENUE_LINK_CLASS =
  'flex items-center gap-2 font-display wrap-anywhere italic underline decoration-1 underline-offset-4';
const LONG_VENUE_CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: '',
  long: 'text-ticket-venue ticket-split:text-ticket-venue-wide ticket-split:lg:text-ticket-venue-wide',
  longest: 'text-body ticket-split:text-title ticket-split:lg:text-title',
};
const PRIZE_CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'text-ticket-prize',
  long: 'text-meta',
  longest: 'text-meta',
};
const ACTIONS_CLASS =
  'fixed inset-x-0 bottom-0 z-10 flex gap-2.5 bg-linear-to-t from-paper from-80% to-transparent px-5 pt-4 ' +
  'pb-[max(28px,env(safe-area-inset-bottom))] ticket-split:static ticket-split:mt-auto ticket-split:flex-wrap ticket-split:bg-none ticket-split:px-12 ticket-split:pt-9 ticket-split:pb-9 md:ticket-stacked:mx-auto md:ticket-stacked:max-w-120';
const COUPON_CLASS =
  'block p-2 bg-highlight text-on-highlight ticket-split:rounded-bl-none ticket-split:rounded-br-sheet-inset';
const POSTER_PART_CLASS =
  'relative flex flex-col overflow-hidden bg-stage-bg ticket-stacked:min-h-16 ticket-split:h-0 ticket-split:min-h-full ticket-split:flex-row ' +
  OPENING_CLASS;
const POSTER_IMAGE_CLASS =
  'block aspect-[auto_210/297] ticket-stacked:min-h-0 ticket-stacked:w-full ticket-stacked:object-contain ' +
  'ticket-split:h-full ticket-split:w-auto ticket-split:max-w-none';
const POSTER_OPENER_CLASS =
  'absolute inset-0 items-end justify-end rounded-none p-3 active:scale-100 text-stage-ink bg-transparent hover:bg-transparent';
const COUPON_STUB_CLASS =
  'flex items-center gap-3.5 rounded-stub border-[1.5px] border-dashed border-ink px-3 py-2 ' +
  'ticket-split:px-9.5 ticket-split:py-2.5';

const LOOK_BY_LAYOUT = {
  poster: {
    split: 'lg',
    ticket:
      'flex flex-col ticket-stacked:min-h-0 ticket-stacked:max-h-full ticket-stacked:w-full md:ticket-stacked:max-w-120 ' +
      'ticket-split:grid ticket-split:w-fit ticket-split:max-w-full ticket-split:grid-cols-[auto_28rem]',
    band:
      'flex flex-wrap items-center gap-x-3.5 gap-y-1 bg-stage-bg px-4.5 py-3.5 text-stage-ink ' +
      'ticket-split:flex-col ticket-split:items-start ticket-split:gap-4.5 ticket-split:bg-transparent ticket-split:px-12 ticket-split:pt-11 ticket-split:pb-0 ticket-split:text-ink',
    dayRow: 'flex items-center gap-3.5 ticket-split:gap-4.5',
    day: 'text-ticket-day ticket-split:text-ticket-day-wide',
    month: 'text-meta text-stage-chord ticket-split:text-body ticket-split:text-accent',
    weekday: 'text-meta text-stage-ink-dim ticket-split:text-body ticket-split:text-ink-soft',
    hour: 'ml-auto gap-2 text-ticket-hour ticket-stacked:text-ticket-hour-fluid ticket-split:ml-0 ticket-split:gap-2.5 ticket-split:text-ticket-hour-wide',
    clock: 'size-6 text-stage-chord ticket-split:size-8 ticket-split:text-accent',
    venue:
      'px-4.5 py-3 text-ticket-venue text-ink ticket-split:px-12 ticket-split:pt-4.5 ticket-split:pb-0 ticket-split:text-ticket-venue-wide',
    message:
      'px-4.5 pb-4 ticket-stacked:order-last ticket-split:px-12 ticket-split:pt-4.5 ticket-split:pb-0',
  },
  date: {
    split: 'md',
    ticket:
      'flex min-h-0 max-h-full flex-col ticket-split:w-full ticket-split:max-w-240 ticket-split:flex-row',
    band:
      'flex flex-col gap-3.5 bg-stage-bg px-5.5 pt-5.5 pb-3.5 text-stage-ink ' +
      OPENING_CLASS +
      ' ' +
      'ticket-split:min-h-140 ticket-split:w-105 ticket-split:shrink-0 ticket-split:justify-center ticket-split:gap-6 ticket-split:px-10 ticket-split:py-12',
    dayRow:
      'flex items-center gap-4 ticket-split:flex-col ticket-split:items-start ticket-split:gap-6',
    day: 'text-ticket-day-hero ticket-split:text-ticket-day-giant',
    month: 'text-body text-stage-chord ticket-split:tracking-[0.16em]',
    weekday: 'text-body text-stage-ink-dim ticket-split:tracking-[0.16em]',
    hour: 'gap-2.5 text-ticket-hour-hero ticket-split:gap-3 ticket-split:text-ticket-hour-giant',
    clock: 'size-7 text-stage-chord ticket-split:size-10',
    venue:
      'bg-stage-bg px-5.5 pb-6 text-ticket-venue-hero text-stage-ink ' +
      'ticket-split:bg-transparent ticket-split:px-12 ticket-split:pt-12 ticket-split:pb-0 ticket-split:lg:text-ticket-venue-giant ticket-split:text-ink',
    message: 'min-h-23 px-4.5 py-4 ticket-split:px-12 ticket-split:pt-5 ticket-split:pb-0',
  },
} as const satisfies Readonly<Record<TicketLayout, TicketLook>>;

const MESSAGE_FIT_BY_LAYOUT = {
  poster: 'two-lines',
  date: 'room-left',
} as const satisfies Readonly<Record<TicketLayout, ReadableTextFit>>;

interface DateBandProps {
  readonly concert: UpcomingConcert;
  readonly look: TicketLook;
}

function DateBand({ concert, look }: DateBandProps): JSX.Element {
  const { i18n } = useTranslation();
  const date = formatTicketDate(concert.date, i18n.language);
  return (
    <div className={composeClassName(look.band)}>
      <p className={composeClassName('m-0', look.dayRow)}>
        <span className={composeClassName('font-display', look.day)}>{date.day}</span>
        <span className={MONTHS_CLASS}>
          <span className={look.month}>{date.month}</span>
          <span className={look.weekday}>{date.weekday}</span>
        </span>
      </p>
      <p
        className={composeClassName(
          'm-0 flex items-center font-display font-semibold whitespace-nowrap',
          look.hour,
        )}
      >
        <Icon name="clock" className={look.clock} />
        {date.hour}
      </p>
    </div>
  );
}

interface PosterProps {
  readonly source: string;
  readonly venue: string;
}

function Poster({ source, venue }: PosterProps): JSX.Element {
  const { t } = useTranslation();
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const isStacked = useIsMediaQueryMatching(BREAKPOINT_BELOW_LG);
  const alternativeText = t('concerts.posterAlt', { venue });
  return (
    <div className={POSTER_PART_CLASS}>
      <PreviewImage
        source={source}
        alternativeText={alternativeText}
        className={POSTER_IMAGE_CLASS}
      />
      {isStacked ? (
        <Button
          variant="quiet"
          icon="expand"
          aria-label={t('concerts.posterOpen')}
          title={t('concerts.posterOpen')}
          className={POSTER_OPENER_CLASS}
          onClick={() => setIsViewerOpen(true)}
        />
      ) : null}
      {isStacked && isViewerOpen ? (
        <Sheet
          title={t('concerts.posterTitle')}
          label={alternativeText}
          size="full"
          onClose={() => setIsViewerOpen(false)}
        >
          <div data-fits-sheet className="flex min-h-0 flex-1 flex-col">
            <PreviewImage
              source={source}
              alternativeText={alternativeText}
              className="min-h-0 w-full flex-1 object-contain"
            />
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}

interface VenueProps {
  readonly venue: string | null;
  readonly look: TicketLook;
  readonly isLast: boolean;
}

function Venue({ venue, look, isLast }: VenueProps): JSX.Element {
  const { t } = useTranslation();
  const className = composeClassName(
    VENUE_LINK_CLASS,
    look.venue,
    LONG_VENUE_CLASS_BY_SIZE[selectTitleSize(venue ?? '')],
    isLast && 'rounded-b-lg-inset ticket-split:rounded-none',
  );
  if (venue === null) {
    return (
      <p className={composeClassName('m-0', className, 'no-underline')}>
        {t('concerts.venueUnknown')}
      </p>
    );
  }
  return (
    <a href={buildVenueMapUrl(venue)} target="_blank" rel="noreferrer" className={className}>
      <Icon name="mapPin" className="size-5 not-italic ticket-split:size-6.5" />
      {venue}
    </a>
  );
}

interface PrizeCouponProps {
  readonly prize: NonNullable<UpcomingConcert['prize']>;
  readonly isLast: boolean;
}

function PrizeCoupon({ prize, isLast }: PrizeCouponProps): JSX.Element {
  return (
    <>
      <HorizontalPerforation />
      <p className={composeClassName('m-0', isLast && 'rounded-b-lg-inset', COUPON_CLASS)}>
        <span className={COUPON_STUB_CLASS}>
          <Icon name={PRIZE_ICON_GLYPH[prize.icon]} className="size-9" />
          <span
            className={composeClassName(
              'min-w-0 font-display font-semibold',
              PRIZE_CLASS_BY_SIZE[selectTitleSize(prize.label)],
            )}
          >
            {prize.label}
          </span>
        </span>
      </p>
    </>
  );
}

// @FollowsBlueprint organism-presentational
export function ConcertTicket({ concert, actions }: ConcertTicketProps): JSX.Element {
  const { t } = useTranslation();
  const layout = selectTicketLayout(concert.posterUrl);
  const look = LOOK_BY_LAYOUT[layout];
  const band = <DateBand concert={concert} look={look} />;
  const isMessageAfterCoupon = layout === 'poster' && concert.message !== null;
  const isVenueLast = concert.message === null && concert.prize === null;
  return (
    <article data-ticket-split={look.split} className={composeClassName(TICKET_CLASS, look.ticket)}>
      {concert.posterUrl === null ? (
        band
      ) : (
        <Poster source={concert.posterUrl} venue={concert.venue ?? ''} />
      )}
      <div className={DETAILS_CLASS}>
        <VerticalPerforation />
        {concert.posterUrl === null ? null : band}
        <Venue venue={concert.venue} look={look} isLast={isVenueLast} />
        {concert.message === null ? null : (
          <div
            className={composeClassName(
              'flex flex-col text-body text-ink-soft ticket-split:text-ticket-message',
              look.message,
            )}
          >
            <ReadableText
              name={t('concerts.message')}
              text={concert.message}
              fit={MESSAGE_FIT_BY_LAYOUT[layout]}
              className="min-h-0"
            />
          </div>
        )}
        <div className={ACTIONS_CLASS}>{actions}</div>
        {concert.prize === null ? null : (
          <PrizeCoupon prize={concert.prize} isLast={!isMessageAfterCoupon} />
        )}
      </div>
    </article>
  );
}
