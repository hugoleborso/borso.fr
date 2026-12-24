import { describe, expect, it } from 'vitest';
import { measureCssLength, readUtilityValue } from './css-length.test-utils';

const PHONE = { width: 375, height: 667 };
const TALL_PHONE = { width: 375, height: 812 };
const COMPUTER = { width: 1_280, height: 720 };

const WEEK_COUNT = 5;
const PHONE_TABS = 44;
const PHONE_WEEKDAYS = 16.25;
const PHONE_WEEK_GAPS = 5 * 4;
const PHONE_SHOWN_DAY = 76;
const PHONE_NAVIGATION = 72;
const COMPUTER_AROUND_THE_WEEKS = 376.25;

const POSTER_EMS = 39.8;
const POSTER_BEFORE_THE_ROOM_RAN_OUT = 327;
const TWO_FIELD_ERRORS_FORM = 718 - POSTER_BEFORE_THE_ROOM_RAN_OUT;
const OFFLINE_GOAL_FORM = 730 - POSTER_BEFORE_THE_ROOM_RAN_OUT;
const EXPIRED_REQUEST = 682 - POSTER_BEFORE_THE_ROOM_RAN_OUT;

type Screen = Parameters<typeof measureCssLength>[1];

function measureDaysOnPhone(screen: Screen): number {
  const measure = (name: string) => measureCssLength(`var(${name})`, screen);
  return (
    measure('--install-height') +
    measure('--score-height') +
    PHONE_TABS +
    2 * measure('--panel-padding') +
    measure('--panel-gap') +
    PHONE_WEEKDAYS +
    PHONE_WEEK_GAPS +
    WEEK_COUNT * measure('--day-height') +
    PHONE_SHOWN_DAY +
    PHONE_NAVIGATION
  );
}

function measurePoster(screen: Screen): number {
  return POSTER_EMS * measureCssLength(readUtilityValue('text-poster-phone', 'font-size'), screen);
}

// @FollowsBlueprint test-pure-unit
describe('the room of each screen', () => {
  it('holds the five weeks of January and the shown day on a computer', () => {
    const weeks = WEEK_COUNT * measureCssLength('var(--day-height)', COMPUTER);
    expect(COMPUTER_AROUND_THE_WEEKS + weeks).toBeLessThanOrEqual(COMPUTER.height);
  });

  it.each([
    ['a sign-up with two field errors', TWO_FIELD_ERRORS_FORM],
    ['a goal refused offline', OFFLINE_GOAL_FORM],
    ['an expired authorisation', EXPIRED_REQUEST],
  ])('leaves %s whole under the poster of a phone', (_screen, contentHeight) => {
    expect(measurePoster(PHONE) + contentHeight).toBeLessThanOrEqual(PHONE.height);
  });

  it('keeps the full poster on a tall phone', () => {
    expect(measurePoster(TALL_PHONE)).toBeCloseTo(0.49 * TALL_PHONE.height, 0);
  });

  it.each([PHONE, TALL_PHONE])('holds the days on a phone of $height pixels', (phone) => {
    expect(measureDaysOnPhone(phone)).toBeLessThanOrEqual(phone.height);
  });

  it.each([PHONE, TALL_PHONE])(
    'holds the days and the install invitation on an iPhone of $height pixels',
    (phone) => {
      const invited = { ...phone, hasInstallInvitation: true };
      expect(measureCssLength('var(--install-height)', invited)).toBeGreaterThan(0);
      expect(measureDaysOnPhone(invited)).toBeLessThanOrEqual(phone.height);
    },
  );
});
