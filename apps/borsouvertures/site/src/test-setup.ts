import { afterEach } from 'vitest';

const HAS_A_PAGE = typeof document !== 'undefined';

if (HAS_A_PAGE) {
  const { cleanup } = await import('@testing-library/react');
  afterEach(() => {
    cleanup();
  });
}
