import { describe, expect, it, vi } from 'vitest';
import { applyBackStep, selectBackStep } from './back-navigation.core';

const FALLBACK_HREF = '/commitments';

describe('selectBackStep', () => {
  it('goes back when the router pushed an in-app entry before this one', () => {
    expect(selectBackStep({ idx: 1, key: 'k1', usr: null }, FALLBACK_HREF)).toEqual({
      kind: 'go-back',
    });
  });

  it('replaces the page with the fallback on the first entry of the tab', () => {
    expect(selectBackStep({ idx: 0, key: 'k1', usr: null }, FALLBACK_HREF)).toEqual({
      kind: 'replace',
      href: FALLBACK_HREF,
    });
  });

  it('replaces the page with the fallback when the entry carries no router state', () => {
    expect(selectBackStep(null, FALLBACK_HREF)).toEqual({ kind: 'replace', href: FALLBACK_HREF });
    expect(selectBackStep({ idx: 'one' }, FALLBACK_HREF)).toEqual({
      kind: 'replace',
      href: FALLBACK_HREF,
    });
  });
});

describe('applyBackStep', () => {
  it('goes back for a go-back step and replaces for a replace step', () => {
    const goBack = vi.fn();
    const replace = vi.fn();
    applyBackStep({ kind: 'go-back' }, { goBack, replace });
    expect(goBack).toHaveBeenCalledOnce();
    expect(replace).not.toHaveBeenCalled();
    applyBackStep({ kind: 'replace', href: FALLBACK_HREF }, { goBack, replace });
    expect(replace).toHaveBeenCalledExactlyOnceWith(FALLBACK_HREF);
    expect(goBack).toHaveBeenCalledOnce();
  });
});
