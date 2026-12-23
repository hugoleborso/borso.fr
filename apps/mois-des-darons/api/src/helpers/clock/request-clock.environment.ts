import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { selectRequestNow } from './request-clock.core';

const TEST_SEED_FLAG_ON = '1';
const NO_COOKIE = '';

export const CLOCK_COOKIE_NAME = 'mois_des_darons_test_clock';

// @FollowsBlueprint environment-reader
export function isTestClockAllowed(): boolean {
  return process.env.ALLOW_TEST_SEED === TEST_SEED_FLAG_ON;
}

export function readRequestNow(context: Context): Date {
  return selectRequestNow({
    isTestClockAllowed: isTestClockAllowed(),
    clockCookie: getCookie(context, CLOCK_COOKIE_NAME) ?? NO_COOKIE,
    realNow: new Date(),
  });
}
