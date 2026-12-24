// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderMarkdownToSafeHtml, renderTitleToSafeHtml } from './markdown.utils';

describe('renderMarkdownToSafeHtml', () => {
  it('renders headings and lists', () => {
    expect(renderMarkdownToSafeHtml('# Titre\n\n- un', undefined)).toBe(
      '<h1>Titre</h1>\n<ul>\n<li>un</li>\n</ul>\n',
    );
  });

  it('renders a wikilink as an in-app anchor', () => {
    expect(renderMarkdownToSafeHtml('[[second-brain/moi|Alex]]', undefined)).toBe(
      '<p><a href="/brain/page/second-brain/moi">Alex</a></p>\n',
    );
  });

  it('shows the title of a linked page, its marks read as text', () => {
    expect(
      renderMarkdownToSafeHtml('Avec [[a/revue-atlas]] et [[a/acme]]', {
        'a/revue-atlas': 'Revue [Atlas] n_1_',
      }),
    ).toBe(
      '<p>Avec <a href="/brain/page/a/revue-atlas">Revue [Atlas] n_1_</a> et <a href="/brain/page/a/acme">Acme</a></p>\n',
    );
  });

  it('removes scripts and inline handlers', () => {
    const html = renderMarkdownToSafeHtml(
      '<img src="x" onerror="alert(1)"><script>alert(2)</script>',
      undefined,
    );
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('<script');
  });

  it('keeps a single line break, as Talos writes its briefs', () => {
    expect(renderMarkdownToSafeHtml('un\ndeux', undefined)).toBe('<p>un<br>deux</p>\n');
  });

  it('renders GitHub tables', () => {
    expect(renderMarkdownToSafeHtml('| a |\n|---|\n| b |', undefined)).toContain('<td>b</td>');
  });

  it('keeps a horizontal rule that is not a front matter fence', () => {
    expect(renderMarkdownToSafeHtml('# Lucie\n\n---\n\nfin', undefined)).toContain('<hr>');
  });

  it('does not render the front matter as text', () => {
    expect(renderMarkdownToSafeHtml('---\ntype: x\n---\nCorps', undefined)).toBe('<p>Corps</p>\n');
  });
});

describe('a page title', () => {
  const TITLE = 'Point **R&D** avec [[second-brain/personnes/alice]]';

  it('renders its links and marks without a paragraph around them', () => {
    expect(renderTitleToSafeHtml(TITLE, undefined)).toBe(
      'Point <strong>R&amp;D</strong> avec <a href="/brain/page/second-brain/personnes/alice">Alice</a>',
    );
  });

  it('names a linked page by its title', () => {
    expect(
      renderTitleToSafeHtml('Avec [[a/berenice]]', { 'a/berenice': 'Bérénice Castelnau' }),
    ).toBe('Avec <a href="/brain/page/a/berenice">Bérénice Castelnau</a>');
  });

  it('removes an inline handler', () => {
    expect(renderTitleToSafeHtml('<img src="x" onerror="alert(1)">', undefined)).toBe(
      '<img src="x">',
    );
  });
});
