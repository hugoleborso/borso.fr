import { describe, expect, it } from 'vitest';
import { listRefusalsOf, type Tree } from './in-memory-repository.adapter.ts';
import { gate } from './stylesheet-contents.gate.ts';

const STYLESHEET = '@theme {\n  --spacing-bar: 1rem;\n}\n';

function checkApplication(files: Tree): string {
  const tree = Object.entries(files).map(([name, text]) => [`apps/demo/site/src/${name}`, text]);
  return listRefusalsOf(gate, { tree: Object.fromEntries(tree) }).join('\n');
}

describe('stylesheet-contents', () => {
  it.each([
    'h-(--spacing-bar)',
    'h-(length:--spacing-bar)',
    'bg-(--color-${tone})',
    'var(--spacing-gone, 1px)',
  ])('accepts %s', (utility) => {
    const result = checkApplication({ 'app.css': STYLESHEET, 'Bar.tsx': utility });
    expect(result).toBe('');
  });

  it.each(['h-(--spacing-gone)', 'h-(length:--spacing-gone)'])(
    'refuses %s, which nothing declares',
    (utility) => {
      const result = checkApplication({ 'app.css': STYLESHEET, 'Bar.tsx': utility });
      expect(result).toContain('reads a property nothing declares: --spacing-gone');
    },
  );

  it('refuses a second stylesheet', () => {
    const result = checkApplication({ 'app.css': STYLESHEET, 'other.css': STYLESHEET });
    expect(result).toContain('apps/demo ships more than one stylesheet');
  });

  it('refuses an application that never starts what its classes need', () => {
    const files = { 'app.css': STYLESHEET, 'main.tsx': 'createRoot(root).render(<App />);' };
    expect(checkApplication(files)).toContain('main.tsx never calls keepLargeTextInItsBox');
    expect(checkApplication(files)).toContain('main.tsx never calls followPageSlide');
    const starts = 'keepLargeTextInItsBox();\nfollowPageSlide();';
    const kept = { ...files, 'main.tsx': `${starts}\n${files['main.tsx']}` };
    expect(checkApplication(kept)).toBe('');
  });

  it('refuses a second entry that never starts what its classes need', () => {
    const files = { 'app.css': STYLESHEET, 'art/main.tsx': 'createRoot(root).render(<App />);' };
    expect(checkApplication(files)).toContain('art/main.tsx never calls followPageSlide');
  });

  it.each(['fixed top-6', 'group fixed', 'block lg:fixed', '!fixed', 'fixed! top-0'])(
    'refuses class="%s" in an HTML page, on its line',
    (classes) => {
      const page = `<body>\n<button class="${classes}"></button>\n</body>`;
      const refusals = checkApplication({ 'app.css': STYLESHEET, 'index.html': page });
      expect(refusals).toContain('index.html:2');
      expect(refusals).toContain('Write `pinned`');
    },
  );

  it.each(['pinned top-6', 'table-fixed', 'bg-fixed'])('accepts class="%s" there', (classes) => {
    const page = `<button class="${classes}"></button>`;
    expect(checkApplication({ 'app.css': STYLESHEET, 'index.html': page })).toBe('');
  });

  it('refuses a large text size that no screen can shrink', () => {
    const sizes = '--text-title: 22px;\n  --text-hero: 2.5rem;\n  --text-body: 1rem;';
    const refusals = checkApplication({ 'tokens.css': `@theme {\n  ${sizes}\n}\n` });
    expect(refusals).toContain('--text-title: 22px;');
    expect(refusals).toContain('--text-hero: 2.5rem;');
    expect(refusals).not.toContain('--text-body');
  });

  it('accepts a large text size that is a share of the screen', () => {
    const stylesheet = '@theme {\n  --text-title: min(22px, 5.8667vw);\n}\n';
    expect(checkApplication({ 'tokens.css': stylesheet })).toBe('');
  });

  it.each([
    ['a map of classes', 'clock.ts', "const FACE_BY_PLACE = { bar: 'text-[1.375rem]' };"],
    ['an important class', 'score.tsx', '<b className="!text-[40px]" />'],
    ['a typed length', 'score.tsx', '<b className="text-[length:40px]" />'],
    ['a calculation', 'score.tsx', '<b className="text-[calc(40px)]" />'],
    ['a raw property', 'score.tsx', '<b className="[font-size:calc(40px)]" />'],
    ['a floor', 'rail.tsx', '<h1 className="text-[clamp(38px,4.2vw,56px)]" />'],
    ['the style of a page', 'mom.html', '<style>h1 { font-size: 3em; }</style>'],
    ['a calculation of a page', 'mom.html', '<style>h1 { font-size: calc(40px); }</style>'],
    ['a floor of a page', 'mom.html', '<style>h1 { font-size: max(9vw, 40px); }</style>'],
    ['the short form of a page', 'mom.html', '<style>h1 { font:700 40px/1 serif; }</style>'],
    ['the short form alone', 'mom.html', '<style>h1 { font: 2rem serif; }</style>'],
    ['a floor in the short form', 'a.html', '<p style="font:700 max(9vw, 40px)/1 serif">'],
    ['a calculation in the short form', 'a.html', '<p style="font: var(--w) calc(40px) serif">'],
    ['the short form in a class', 'a.tsx', '<b className="[font:700_40px_serif]" />'],
    ['a floor in a class', 'a.tsx', '<b className="text-[max(40px,9vw)]" />'],
    ['a second floor in a class', 'a.tsx', '<b className="text-[max(9vw,_40px)]" />'],
    ['a floor after a calculation', 'a.html', '<p style="font-size:max(calc(1vw + 1px), 40px)">'],
    ['a style of its own', 'mom.html', '<p style="font-size: 40px">Hi</p>'],
    ['a page of markup', 'index.html', '<a class="text-[22px]">Art</a>'],
  ])('refuses a large fixed text in %s', (_case, name, text) => {
    const refusals = checkApplication({ 'tokens.css': STYLESHEET, [name]: text });
    expect(refusals).toContain('keeps its size on every screen');
  });

  it('does not take the line height of a short font for its size', () => {
    const page = '<style>p { font: 700 16px / 24px serif; }</style>';
    expect(checkApplication({ 'tokens.css': STYLESHEET, 'index.html': page })).toBe('');
  });

  it.each([
    'text-[13px]',
    'text-[11.3em]',
    'type-26',
    'text-[max(13px,min(5vw,40px))]',
    '[font:700_min(5vw,_40px)_serif]',
    'text-[min(3rem,20cqi)]',
  ])('accepts %s', (name) => {
    const text = `<b className="${name}" />`;
    expect(checkApplication({ 'tokens.css': STYLESHEET, 'a.tsx': text })).toBe('');
  });
});
