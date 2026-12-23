// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { i18next } from '@/i18n/i18n';
import { say } from './training-machine.test-utils';
import { useTrainingText } from './training-text.hook';

beforeEach(async () => {
  await i18next.changeLanguage('fr');
});

// @FollowsBlueprint test-component-render
it('reads a text in the language of the reader, and an unknown key as it is', () => {
  const readText = renderHook(() => useTrainingText()).result.current;
  expect(readText(say('Fork', 'Fourchette'))).toBe('Fourchette');
  expect(
    readText({ kind: 'key', key: 'drills.vision.tap.spoken-prompt', values: { square: 'e4' } }),
  ).toBe('Touche la case e4');
  expect(readText({ kind: 'key', key: 'drills.not-written' })).toBe('drills.not-written');
});
