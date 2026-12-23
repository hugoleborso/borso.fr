import { describe, expect, it } from 'vitest';
import english from '../../i18n/en.json';
import french from '../../i18n/fr.json';
import { flattenKeys } from '../../i18n/i18n.utils';
import { PRIVACY_SECTIONS } from './privacy-text.core';

const ENGLISH_KEYS = new Set(flattenKeys(english));
const FRENCH_KEYS = new Set(flattenKeys(french));

describe('PRIVACY_SECTIONS', () => {
  it('lists what is stored, why, who sees it, where, what is never done and how to ask', () => {
    expect(PRIVACY_SECTIONS.map((section) => section.titleKey)).toEqual([
      'privacy.stored.title',
      'privacy.purposes.title',
      'privacy.recipients.title',
      'privacy.hosting.title',
      'privacy.never.title',
      'privacy.rights.title',
    ]);
  });

  it('gives every section at least one item', () => {
    for (const section of PRIVACY_SECTIONS) {
      expect(section.itemKeys.length).toBeGreaterThan(0);
    }
  });

  it('reads every title and item in English and in French', () => {
    const keys = PRIVACY_SECTIONS.flatMap((section) => [section.titleKey, ...section.itemKeys]);
    expect(keys.filter((key) => !ENGLISH_KEYS.has(key))).toEqual([]);
    expect(keys.filter((key) => !FRENCH_KEYS.has(key))).toEqual([]);
  });
});
