// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

function PageWithoutHeader(): JSX.Element {
  const { isFolded, followScroll } = useHeaderFold('[data-list]');
  return (
    <section onScrollCapture={followScroll}>
      <p data-folded={isFolded}>Alone</p>
      <div data-list data-testid="list" />
    </section>
  );
}

function scrollTo(testId: string, scrollTop: number, scrollHeight = 900): void {
  const element = screen.getByTestId(testId);
  Object.defineProperty(element, 'scrollHeight', { value: scrollHeight, configurable: true });
  Object.defineProperty(element, 'clientHeight', { value: 100, configurable: true });
  element.scrollTop = scrollTop;
  fireEvent.scroll(element);
}

function isFolded(text: string): boolean {
  return screen.getByText(text).closest('[data-folded=true]') !== null;
}

// @FollowsBlueprint test-component-render
describe('a header that folds over its list', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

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

  it('stays open over a list that the room of the header would show whole', () => {
    render(<FoldingPage />, { wrapper: MemoryRouter });
    vi.spyOn(screen.getByRole('banner'), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 375, 180),
    );
    scrollTo('list', 60, 288);
    expect(isFolded('16 songs')).toBe(false);
    scrollTo('list', 60, 289);
    expect(isFolded('16 songs')).toBe(true);
  });

  it('counts no height for a page that has no header', () => {
    render(<PageWithoutHeader />);
    scrollTo('list', 60, 108);
    expect(isFolded('Alone')).toBe(false);
    scrollTo('list', 60, 109);
    expect(isFolded('Alone')).toBe(true);
  });
});
