// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PageTitle } from './PageTitle';

const LOW_PHONE_CLASS = 'max-sm:short-screen:text-body';

describe('PageTitle', () => {
  afterEach(cleanup);

  it('writes a long title smaller on a low phone screen, and a usual one at its own size', () => {
    render(<PageTitle title="Le dernier train de nuit pour la grande ville au bord de mer" />);
    expect(screen.getByRole('heading').classList.contains(LOW_PHONE_CLASS)).toBe(true);
    cleanup();
    render(<PageTitle title="Avignon Nice" />);
    expect(screen.getByRole('heading').classList.contains(LOW_PHONE_CLASS)).toBe(false);
  });
});
