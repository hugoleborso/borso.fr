import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';
import { z } from 'zod';

export const LANGUAGES = ['fr', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_NAME_KEY = {
  fr: 'settings.languageName.fr',
  en: 'settings.languageName.en',
} as const satisfies Record<Language, string>;

export interface DeviceProfile {
  readonly nickname: string;
  readonly lastGameCode: string | null;
  readonly language: Language | null;
  readonly isVibrating: boolean;
  readonly isSoundOn: boolean;
}

export const SEAT_TOKEN_KEY_PREFIX = 'archipel.seat.';
export const PROFILE_KEY = 'archipel.profile';

const FALLBACK_LANGUAGE: Language = 'fr';
const REGION_SUFFIX = /-.*$/u;

const EMPTY_PROFILE: DeviceProfile = {
  nickname: '',
  lastGameCode: null,
  language: null,
  isVibrating: true,
  isSoundOn: true,
};

const profileSchema = z.object({
  nickname: z.string().catch(''),
  lastGameCode: z.string().nullable().catch(null),
  language: z.enum(LANGUAGES).nullable().catch(null),
  isVibrating: z.boolean().catch(true),
  isSoundOn: z.boolean().catch(true),
});

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function readProfile(rawValue: string | null): DeviceProfile {
  return parseStoredRecord(rawValue, profileSchema) ?? EMPTY_PROFILE;
}

export function withProfileChange(
  profile: DeviceProfile,
  change: Partial<DeviceProfile>,
): DeviceProfile {
  return { ...profile, ...change };
}

export function composeSeatTokenKey(code: string): string {
  return `${SEAT_TOKEN_KEY_PREFIX}${code}`;
}

export function readSeatToken(rawValue: string | null): string | null {
  return rawValue === null || rawValue.length === 0 ? null : rawValue;
}

function isLanguage(tag: string): tag is Language {
  return LANGUAGES.some((language) => language === tag);
}

export function pickLanguage(chosen: Language | null, deviceTags: readonly string[]): Language {
  if (chosen !== null) return chosen;
  const primaryTags = deviceTags.map((tag) => tag.replace(REGION_SUFFIX, '').toLowerCase());
  return primaryTags.find(isLanguage) ?? FALLBACK_LANGUAGE;
}

export function selectNextLanguage(language: Language): Language {
  return language === 'fr' ? 'en' : 'fr';
}
