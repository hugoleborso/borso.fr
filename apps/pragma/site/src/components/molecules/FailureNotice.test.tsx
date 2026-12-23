// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';
import { FailureNotice } from './FailureNotice';

const REFUSAL = new Error('update 500');

// @FollowsBlueprint test-component-render
describe('FailureNotice', () => {
  afterEach(async () => {
    cleanup();
    await i18next.changeLanguage('en');
  });

  it.each([
    ['en', 'The latest data could not be loaded. Check the connection.'],
    ['fr', 'Les dernières données n’ont pas pu être chargées. Vérifie la connexion.'],
  ])('says a failed read in a sentence in %s', async (language, sentence) => {
    await i18next.changeLanguage(language);
    render(<FailureNotice readError={REFUSAL} />);
    expect(screen.getByRole('alert').textContent).toBe(sentence);
  });

  it('says the failed change first, since it is the one the member just asked for', () => {
    render(<FailureNotice changeError={REFUSAL} readError={REFUSAL} />);
    expect(screen.getByRole('alert').textContent).toBe('The change could not be saved. Try again.');
  });

  it('says nothing when nothing failed', () => {
    render(<FailureNotice changeError={null} readError={null} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
