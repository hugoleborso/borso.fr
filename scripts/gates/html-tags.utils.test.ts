import { describe, expect, it } from 'vitest';
import { listTagMentions } from './html-tags.utils.ts';

function readTags(html: string, name = 'script') {
  return listTagMentions(html, name).map(({ line, attributes }) => ({
    line,
    attributes: attributes === null ? null : Object.fromEntries(attributes),
  }));
}

describe('listTagMentions', () => {
  it('reads a tag whatever its lines, quotes, case and order', () => {
    expect(readTags("<p>\n<SCRIPT\n  Src=/a.js\n  data-if='a>b' defer></SCRIPT>")).toStrictEqual([
      { line: 2, attributes: { src: '/a.js', 'data-if': 'a>b', defer: '' } },
    ]);
  });

  it('reads each tag of the page, a template and its content included', () => {
    const html = '<script src="a"></script><template><script src="b"></script></template>';

    expect(readTags(html).map(({ attributes }) => attributes)).toStrictEqual([
      { src: 'a' },
      { src: 'b' },
    ]);
  });

  it('leaves out a tag inside a comment, and keeps the line of the next one', () => {
    expect(readTags('<!-- <script>\n</script> -->\n<script></script>')).toStrictEqual([
      { line: 3, attributes: {} },
    ]);
  });

  it('leaves out a tag whose name only starts the same', () => {
    expect(readTags('<script-loader></script-loader><scripts></scripts>')).toStrictEqual([]);
    expect(readTags('<meta-a></meta-a><meta name="b">', 'meta')).toStrictEqual([
      { line: 1, attributes: { name: 'b' } },
    ]);
  });

  it('gives no attributes for a tag the page never closes', () => {
    expect(readTags('<script src="/a.js"')).toStrictEqual([{ line: 1, attributes: null }]);
  });

  it('ends a comment where a browser ends it', () => {
    expect(readTags('<!--><script src="a"></script><p>-->')).toStrictEqual([
      { line: 1, attributes: { src: 'a' } },
    ]);
    expect(readTags('<!-- <script src="a"></script>')).toStrictEqual([]);
  });

  it('reads a tag after a script whose text opens a comment', () => {
    const html = '<script>const a = "<!--"</script><script src="b"></script><!-- x -->';

    expect(readTags(html).map(({ attributes }) => attributes)).toStrictEqual([{}, { src: 'b' }]);
  });

  it('keeps the first of two attributes of one name', () => {
    expect(readTags('<script type="text/javascript" type="module"></script>')).toStrictEqual([
      { line: 1, attributes: { type: 'text/javascript' } },
    ]);
  });

  it('gives no attributes for a tag written inside another element of text', () => {
    expect(readTags('<title><script src="a"></script></title>')).toStrictEqual([
      { line: 1, attributes: null },
    ]);
  });
});
