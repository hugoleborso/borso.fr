// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActionRow } from './atoms/ActionRow';
import { HeaderChip } from './atoms/HeaderChip';
import { PageShell } from './atoms/PageShell';
import { RAISED_BUTTON_CLASS_BY_TONE } from './atoms/raised-button.variants';
import { SEGMENT_CLASS_BY_STATE, SEGMENT_TRACK_CLASS } from './atoms/segment.variants';
import {
  TABLE_BUTTON_CLASS_BY_SIZE,
  TABLE_BUTTON_CLASS_BY_TONE,
} from './atoms/table-button.variants';
import { ScreenView } from './atoms/ScreenView';
import { TableCard } from './atoms/TableCard';
import { ScreenHeader } from './molecules/ScreenHeader';
import { BottomNavigation } from './organisms/BottomNavigation';
import '@site/i18n/i18n.setup';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const tokens = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../styles/tokens.css'),
  'utf8',
);

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function mount(node: ReactNode): HTMLElement {
  act(() => {
    stage.root?.render(node);
  });
  const rendered = stage.container?.firstElementChild;
  if (!(rendered instanceof HTMLElement)) throw new TypeError('nothing rendered');
  return rendered;
}

function classesOf(element: Element | null | undefined): readonly string[] {
  return element?.getAttribute('class')?.split(' ') ?? [];
}

beforeEach(() => {
  const container = document.createElement('div');
  document.body.append(container);
  stage.container = container;
  stage.root = createRoot(container);
});

afterEach(() => {
  act(() => stage.root?.unmount());
  stage.container?.remove();
});

// @FollowsBlueprint test-component-render
describe('PageShell', () => {
  it('lays the lined paper with the artboards 3 px inset at the top and above the safe area', () => {
    const shell = mount(<PageShell>page</PageShell>);
    expect(classesOf(shell)).toEqual(
      expect.arrayContaining(['pt-[3px]', 'px-2', 'gap-[5px]', 'pb-safe-gap', 'h-full']),
    );
    expect(tokens).toContain('padding-bottom: calc(env(safe-area-inset-bottom) + 3px);');
  });

  it('lays its own paper on the wooden table only, so a paper screen draws one gradient and no seam', () => {
    const onTable = mount(
      <ScreenView entrance="none" surface="table">
        <PageShell>page</PageShell>
      </ScreenView>,
    );
    expect(onTable.getAttribute('data-surface')).toBe('table');
    const onPaper = mount(
      <ScreenView entrance="none" surface="paper">
        <PageShell>page</PageShell>
      </ScreenView>,
    );
    expect(onPaper.getAttribute('data-surface')).toBe('paper');
    expect(classesOf(onPaper)).toContain('bg-paper');
    const shell = classesOf(onPaper.querySelector('[data-page-shell]'));
    expect(shell).toContain('in-data-[surface=table]:bg-paper');
    expect(shell).not.toContain('bg-paper');
  });

  it('grows with its content when the screen scrolls, so its last rows stay above the bottom bar, and holds a sheet inside itself', () => {
    const shell = mount(<PageShell isScrollable>page</PageShell>);
    expect(classesOf(shell)).toEqual(expect.arrayContaining(['min-h-full', 'relative']));
    expect(classesOf(shell)).toContain('shrink-0');
    expect(classesOf(shell)).not.toContain('h-full');
  });
});

describe('ScreenHeader', () => {
  it('draws one 48 px row with the round back button and a 23 px title', () => {
    const onBack = vi.fn();
    const header = mount(
      <ScreenHeader title="Salon" backLabel="Retour" onBack={onBack} aside={<span>chip</span>} />,
    );
    expect(classesOf(header)).toContain('min-h-12');
    const back = header.querySelector('button');
    expect(back?.getAttribute('aria-label')).toBe('Retour');
    expect(back?.className).toContain(RAISED_BUTTON_CLASS_BY_TONE.paper);
    expect(classesOf(back)).toEqual(expect.arrayContaining(['h-11', 'w-11']));
    expect(classesOf(header.querySelector('h1'))).toEqual(
      expect.arrayContaining(['text-title', 'leading-8']),
    );
    expect(header.textContent).toBe('Salonchip');
    act(() => back?.click());
    expect(onBack).toHaveBeenCalledOnce();
  });

  it.each([
    ['fits one line at full size beside a button', 'Les cousins', true, 'text-title'],
    ['takes two smaller lines beside a button', 'Les marins du dimanche soir', true, 'text-xl'],
    [
      'takes three small lines beside a button',
      'Les navigateurs du dimanche soir',
      true,
      'text-sm',
    ],
    ['keeps its full size with the row to itself', 'Mot de passe oublié', false, 'text-title'],
  ] as const)('writes a title that %s', (_case, title, hasAside, className) => {
    const header = mount(
      <ScreenHeader
        title={title}
        backLabel="Retour"
        onBack={vi.fn()}
        aside={hasAside ? <span>chip</span> : undefined}
      />,
    );
    expect(classesOf(header.querySelector('h1'))).toContain(className);
    expect(header.querySelector('h1')?.className).not.toMatch(/truncate|line-clamp/);
  });
});

describe('ActionRow', () => {
  it('pins its buttons to the bottom, top aligned with the 8 px gap of the artboards', () => {
    const row = mount(<ActionRow>actions</ActionRow>);
    expect(row.hasAttribute('data-action-row')).toBe(true);
    expect(classesOf(row)).toEqual(
      expect.arrayContaining(['mt-auto', 'items-start', 'gap-2', 'shrink-0']),
    );
  });
});

describe('HeaderChip', () => {
  it('draws the 36 px chip of the lobby header as text, and as a button once it can be pressed', () => {
    const chip = mount(<HeaderChip>Classique · 10</HeaderChip>);
    expect(chip.tagName).toBe('SPAN');
    expect(classesOf(chip)).toEqual(
      expect.arrayContaining(['bg-chip', 'rounded-full', 'h-9', 'text-label']),
    );
    const onPress = vi.fn();
    const pressable = mount(
      <HeaderChip label="Tour" onPress={onPress}>
        12
      </HeaderChip>,
    );
    expect(pressable.tagName).toBe('BUTTON');
    expect(classesOf(pressable)).toEqual(
      expect.arrayContaining(['brass-button', 'face-paper', 'h-11']),
    );
    expect(pressable.getAttribute('aria-label')).toBe('Tour');
    act(() => pressable.click());
    expect(onPress).toHaveBeenCalledOnce();
  });
});

describe('TableCard', () => {
  it('draws the plain panel without an edge and the highlighted one with the gold edge', () => {
    expect(classesOf(mount(<TableCard label="Règles">rules</TableCard>))).toEqual(
      expect.arrayContaining(['bg-parchment', 'rounded-panel', 'shadow-panel', 'gap-2']),
    );
    expect(mount(<TableCard label="Règles">rules</TableCard>).getAttribute('aria-label')).toBe(
      'Règles',
    );
    expect(classesOf(mount(<TableCard isHighlighted>code</TableCard>))).toEqual(
      expect.arrayContaining(['border-gold', 'border-2', 'p-2.5']),
    );
    expect(classesOf(mount(<TableCard layout="list">list</TableCard>))).toContain('gap-1');
    expect(classesOf(mount(<TableCard layout="rows">rows</TableCard>))).toContain('gap-0');
  });
});

describe('segment variants', () => {
  it('fills the picked option with brass and leaves the idle one bare on the track', () => {
    expect(SEGMENT_TRACK_CLASS.split(' ')).toEqual(
      expect.arrayContaining(['bg-track', 'rounded-full', 'p-[3px]', 'gap-1']),
    );
    expect(SEGMENT_CLASS_BY_STATE.picked.split(' ')).toEqual(
      expect.arrayContaining(['brass-fill', 'rounded-full', 'h-[46px]']),
    );
    expect(SEGMENT_CLASS_BY_STATE.idle.split(' ')).toEqual(
      expect.arrayContaining(['text-ink-chip', 'h-[46px]']),
    );
    expect(SEGMENT_CLASS_BY_STATE.idle).not.toContain('shadow');
  });
});

describe('table button variants', () => {
  it('maps every tone to one of the four brass-rimmed faces, but the links and the bare icon', () => {
    expect(TABLE_BUTTON_CLASS_BY_TONE.primary).toBe(RAISED_BUTTON_CLASS_BY_TONE.go);
    expect(TABLE_BUTTON_CLASS_BY_TONE.paper).toBe(RAISED_BUTTON_CLASS_BY_TONE.paper);
    expect(TABLE_BUTTON_CLASS_BY_TONE.danger).toBe(RAISED_BUTTON_CLASS_BY_TONE.stop);
    expect(TABLE_BUTTON_CLASS_BY_TONE.choice).toBe(RAISED_BUTTON_CLASS_BY_TONE.paper);
    expect(TABLE_BUTTON_CLASS_BY_TONE.picked).toBe(RAISED_BUTTON_CLASS_BY_TONE.chosen);
    expect(TABLE_BUTTON_CLASS_BY_TONE.chosen).toBe(RAISED_BUTTON_CLASS_BY_TONE.chosen);
    expect(TABLE_BUTTON_CLASS_BY_TONE.bare).not.toContain('brass-button');
    expect(TABLE_BUTTON_CLASS_BY_TONE.link).toContain('text-link');
  });

  it('sizes the buttons at the artboards heights, 56 px for the main action and 52 px for the rest', () => {
    expect(TABLE_BUTTON_CLASS_BY_SIZE.action).toContain('h-14');
    expect(TABLE_BUTTON_CLASS_BY_SIZE.bar).toContain('h-13');
    expect(TABLE_BUTTON_CLASS_BY_SIZE.side).toContain('h-13');
    expect(TABLE_BUTTON_CLASS_BY_SIZE.block).toContain('size-13');
    expect(TABLE_BUTTON_CLASS_BY_SIZE.side).toContain('w-30');
    expect(TABLE_BUTTON_CLASS_BY_SIZE['tile-large']).toContain('h-28');
    expect(TABLE_BUTTON_CLASS_BY_SIZE.row).toContain('h-16');
    expect(TABLE_BUTTON_CLASS_BY_SIZE.play).toContain('size-15');
    expect(TABLE_BUTTON_CLASS_BY_SIZE.speed).toEqual(expect.stringContaining('w-23'));
  });
});

// @FollowsBlueprint test-component-render
describe('the paper under the bottom bar', () => {
  it('is drawn at the height of the screen and cut to the bar, so no seam runs above it', () => {
    const bar = mount(<BottomNavigation current="home" onOpen={vi.fn()} />);
    expect(classesOf(bar)).toEqual(expect.arrayContaining(['isolate', 'overflow-hidden']));
    expect(classesOf(bar)).not.toContain('bg-paper');
    expect(classesOf(bar.querySelector('[data-page-paper]'))).toEqual(
      expect.arrayContaining(['bg-paper', 'absolute', 'bottom-0', 'h-dvh']),
    );
  });
});
