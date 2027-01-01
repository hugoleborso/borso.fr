import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { offerReload } from './reload-offer.adapter';
import { NEW_VERSION_EVENT } from './reload-offer.core';

const PRESS_IS_OVER_MS = 400;
const observers: MutationObserver[] = [];
const BrowserObserver = globalThis.MutationObserver;

class CountedObserver extends BrowserObserver {
  constructor(react: MutationCallback) {
    super(react);
    observers.push(this);
  }
}

const readOffers = () => [...document.querySelectorAll('[data-reload-offer]')];

function draw<Name extends keyof HTMLElementTagNameMap>(name: Name) {
  const element = document.createElement(name);
  document.body.append(element);
  return element;
}

function addSheet(rules: string): CSSStyleSheet | null {
  const style = document.createElement('style');
  style.textContent = rules;
  document.head.append(style);
  return style.sheet;
}

const readRule = (rules: CSSRuleList | undefined): string =>
  [...(rules ?? [])].map((rule) => (rule instanceof CSSStyleRule ? rule.style.cssText : '')).join();

// @FollowsBlueprint test-node-adapter
describe('offerReload', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('MutationObserver', CountedObserver);
  });

  afterEach(() => {
    for (const observer of observers.splice(0)) observer.disconnect();
    document.head.replaceChildren();
    document.body.replaceChildren();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('draws one button in the language of the moment, however many answers are refused', () => {
    let label = 'Load the new version';
    const tellNewVersion = offerReload(() => label);
    label = 'Charger la nouvelle version';
    tellNewVersion();
    tellNewVersion();
    expect(
      [...document.querySelectorAll('button')].map(({ type, textContent }) => [type, textContent]),
    ).toEqual([['button', 'Charger la nouvelle version']]);
    expect(observers).toHaveLength(1);
  });

  it('draws it too when the page is told by the event', () => {
    offerReload(() => 'Load');
    expect(readOffers()).toHaveLength(0);
    globalThis.dispatchEvent(new Event(NEW_VERSION_EVENT));
    expect(readOffers()).toHaveLength(1);
  });

  it('reloads the page once pressed, and never before', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    offerReload(() => 'Load')();
    expect(reload).not.toHaveBeenCalled();
    document.querySelector('button')?.click();
    expect(reload).toHaveBeenCalledOnce();
  });

  it.each(['input', 'textarea'] as const)('waits until the %s is left', (name) => {
    const field = draw(name);
    field.focus();
    const tellNewVersion = offerReload(() => 'Load');
    tellNewVersion();
    vi.advanceTimersByTime(PRESS_IS_OVER_MS);
    expect(readOffers()).toHaveLength(0);
    field.blur();
    vi.advanceTimersByTime(PRESS_IS_OVER_MS - 1);
    expect(readOffers()).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(readOffers()).toHaveLength(1);
  });

  it('waits again when one field leads to the next', () => {
    const [first, second] = [draw('input'), draw('input')];
    first.focus();
    offerReload(() => 'Load')();
    second.focus();
    vi.advanceTimersByTime(PRESS_IS_OVER_MS);
    expect(readOffers()).toHaveLength(0);
    second.blur();
    vi.advanceTimersByTime(PRESS_IS_OVER_MS);
    expect(readOffers()).toHaveLength(1);
  });

  it('stops watching the fields once it shows', () => {
    const field = draw('textarea');
    field.focus();
    offerReload(() => 'Load')();
    field.blur();
    vi.advanceTimersByTime(PRESS_IS_OVER_MS);
    const wait = vi.spyOn(globalThis, 'setTimeout');
    field.focus();
    field.blur();
    expect(wait).not.toHaveBeenCalledWith(expect.any(Function), PRESS_IS_OVER_MS);
  });

  it('listens to nothing where there is no page', () => {
    const listen = vi.spyOn(globalThis, 'addEventListener');
    vi.stubGlobal('document', undefined);
    offerReload(() => 'Load');
    vi.unstubAllGlobals();
    expect(listen).not.toHaveBeenCalled();
  });

  it('does not wait for a button that has the focus', () => {
    draw('button').focus();
    offerReload(() => 'Load')();
    expect(readOffers()).toHaveLength(1);
  });

  it('can be pressed over a sheet that leaves the rest of the page inert', async () => {
    offerReload(() => 'Load')();
    const [offer] = readOffers();
    expect(offer?.getAttribute('data-react-aria-top-layer')).toBe('true');
    expect(offer?.parentElement).toBe(document.body);
    const [under, over] = [draw('dialog'), draw('dialog')];
    await Promise.resolve();
    expect(offer?.parentElement).toBe(document.body);
    for (const sheet of [under, over]) sheet.setAttribute('open', '');
    await Promise.resolve();
    expect(offer?.parentElement).toBe(over);
    over.removeAttribute('open');
    await Promise.resolve();
    expect(offer?.parentElement).toBe(under);
    under.remove();
    await Promise.resolve();
    expect(offer?.parentElement).toBe(document.body);
    const append = vi.spyOn(document.body, 'append');
    document.body.append(document.createElement('p'));
    await Promise.resolve();
    expect(append).toHaveBeenCalledOnce();
  });

  it('takes its room out of every rule of the page, and out of none before', () => {
    const sheet = addSheet(
      '.a { height: 100svh } .b { color: red } [data-reload-offer] { height: 1svh } @media print { .c { height: 50dvh } } @font-face { font-family: d }',
    );
    const tellNewVersion = offerReload(() => 'Load');
    expect(readRule(sheet?.cssRules)).not.toContain('--reload-offer-room');
    tellNewVersion();
    const [whole, plain, own, media] = [...(sheet?.cssRules ?? [])];
    expect(whole?.cssText).toContain('calc(100svh - 100 * var(--reload-offer-room, 0px) / 100)');
    expect(plain?.cssText).toBe('.b { color: red; }');
    expect(own?.cssText).not.toContain('--reload-offer-room');
    expect(media?.cssText).toContain('calc(50dvh - 50 * var(--reload-offer-room, 0px) / 100)');
  });

  it('reads the sheets of its own address alone, because the browser refuses the others', () => {
    const sheet = addSheet('.a { height: 100svh }');
    Object.defineProperty(sheet, 'href', { value: 'https://fonts.test/a.css' });
    offerReload(() => 'Load')();
    expect(readRule(sheet?.cssRules)).not.toContain('--reload-offer-room');
    expect(readOffers()).toHaveLength(1);
  });
});
