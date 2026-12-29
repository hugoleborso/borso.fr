// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import english from '../../i18n/en.json';
import '../../i18n/i18n';
import { FollowFailure } from './FollowFailure';

// @FollowsBlueprint test-component-render
describe('FollowFailure', () => {
  afterEach(cleanup);

  it('names the first runner and counts the others, when their names pass 40 characters', () => {
    render(<FollowFailure names={['Maximilien_Robespierre', 'Alexandre_Montgolfier']} />);

    expect(screen.getByRole('alert').textContent).toBe(
      english.follow.failed.replace('{{name}}', 'Maximilien_Robespierre +1'),
    );
  });
});
