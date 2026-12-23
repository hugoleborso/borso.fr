import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LabelTape } from './LabelTape';
import { StampMark } from './StampMark';

afterEach(cleanup);

// @FollowsBlueprint test-component-render
describe('LabelTape', () => {
  it('prints its text as typed, so a screen reader does not spell capitals', () => {
    render(<LabelTape tone="mustard">30 points</LabelTape>);
    expect(screen.getByText('30 points').textContent).toBe('30 points');
  });
});

describe('StampMark', () => {
  it('stamps only for somebody who accepts motion', () => {
    render(<StampMark>Fait</StampMark>);
    expect(screen.getByText('Fait').className).toContain('motion-safe:animate-stamp');
  });
});
