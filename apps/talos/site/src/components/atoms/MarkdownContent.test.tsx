// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MarkdownContent } from './MarkdownContent';

// @FollowsBlueprint test-component-render
describe('MarkdownContent', () => {
  afterEach(cleanup);

  it('wraps code in a card alone, and breaks the words of a table too wide alone', () => {
    render(<MarkdownContent html="<p>Un texte</p>" />);
    const classes = screen.getByText('Un texte').parentElement?.className.split(' ');
    expect(classes).toContain('not-in-data-text-viewer:[&_pre]:whitespace-pre-wrap');
    expect(classes).toContain('[&_table]:wrap-break-word');
    expect(classes).toContain('[&_table[data-too-wide]]:wrap-anywhere');
  });
});
