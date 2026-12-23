import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { Wordmark } from './Wordmark';

afterEach(cleanup);

// @FollowsBlueprint test-component-render
describe('Wordmark', () => {
  it('reads as the name of the app, whatever the tapes it is cut into', () => {
    render(<Wordmark />);
    expect(screen.getByRole('heading', { name: 'Mois des darons' })).toBeTruthy();
  });
});
