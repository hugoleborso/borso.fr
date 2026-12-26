// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { useHeaderFold } from './header-fold.hook';
import { PageHeader } from './PageHeader';

function FoldingPage(): JSX.Element {
  const { isFolded, followScroll, unfold } = useHeaderFold('[data-list]');
  return (
    <section onScrollCapture={followScroll}>
      <PageHeader
        back={{ to: '/setlists', label: 'Setlists' }}
        title="Concert"
        subtitle="16 songs"
        isFoldedOnPhone={isFolded}
      >
        <button type="button" onClick={unfold}>
          Songs
        </button>
      </PageHeader>
      <div data-list data-testid="list" />
      <div data-testid="other" />
    </section>
  );
}

function scrollTo(testId: string, scrollTop: number): void {
  const element = screen.getByTestId(testId);
  Object.defineProperty(element, 'scrollHeight', { value: 900, configurable: true });
  element.scrollTop = scrollTop;
  fireEvent.scroll(element);
}

function isFolded(text: string): boolean {
  return screen.getByText(text).closest('[data-folded=true]') !== null;
}

// @FollowsBlueprint test-component-render
describe('a header that folds over its list', () => {
  afterEach(cleanup);

  it('leaves the title and the tabs while the list is scrolled, and all of it at the top', () => {
    render(<FoldingPage />, { wrapper: MemoryRouter });
    expect(isFolded('16 songs')).toBe(false);
    scrollTo('list', 60);
    expect(isFolded('16 songs')).toBe(true);
    expect(isFolded('Setlists')).toBe(true);
    expect(isFolded('Concert')).toBe(false);
    expect(isFolded('Songs')).toBe(false);
    scrollTo('list', 0);
    expect(isFolded('16 songs')).toBe(false);
  });

  it('opens again when the member leaves the list', () => {
    render(<FoldingPage />, { wrapper: MemoryRouter });
    scrollTo('list', 60);
    fireEvent.click(screen.getByRole('button', { name: 'Songs' }));
    expect(isFolded('16 songs')).toBe(false);
  });

  it('ignores what scrolls elsewhere on the page', () => {
    render(<FoldingPage />, { wrapper: MemoryRouter });
    scrollTo('other', 60);
    expect(isFolded('16 songs')).toBe(false);
  });
});
