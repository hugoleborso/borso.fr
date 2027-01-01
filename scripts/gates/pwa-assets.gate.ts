import { dirname } from 'node:path';
import { listTagMentions } from './html-tags.utils.ts';
import { readObject } from './json.utils.ts';
import type { Repository } from './repository.types.ts';
import { declareUnreadable, defineGate, type Finding, judgeFindings } from './runner.core.ts';

const REQUIRED_SIZES = ['192x192', '512x512'];

interface Icon {
  readonly source: string;
  readonly sizes: readonly string[];
  readonly purposes: readonly string[];
}

type Link = ReadonlyMap<string, string>;

function listWords(value: unknown, otherwise = ''): string[] {
  return (typeof value === 'string' ? value : otherwise).split(/\s+/u);
}

function readIcons(manifest: string): Icon[] {
  const { icons } = readObject(JSON.parse(manifest));
  return (Array.isArray(icons) ? icons : []).map(readObject).map((icon) => ({
    source: typeof icon.src === 'string' ? icon.src : '',
    sizes: listWords(icon.sizes),
    purposes: listWords(icon.purpose, 'any'),
  }));
}

function listHrefs(links: readonly Link[], relation: string): string[] {
  return links
    .filter((link) => listWords(link.get('rel')?.toLowerCase()).includes(relation))
    .map((link) => link.get('href') ?? '');
}

function listIconFindings(icons: readonly Icon[], isShipped: (path: string) => boolean): Finding[] {
  return [
    ...icons
      .filter(({ source }) => !isShipped(source))
      .map(({ source }) => ({ why: `manifest names ${source}, which is not beside it` })),
    ...REQUIRED_SIZES.filter((size) => !icons.some(({ sizes }) => sizes.includes(size))).map(
      (size) => ({ why: `no ${size} icon, so the install prompt is refused` }),
    ),
    ...(icons.some(({ purposes }) => purposes.includes('maskable'))
      ? []
      : [{ why: 'no maskable icon, so Android crops the square' }]),
  ];
}

function listPageFindings(links: readonly Link[], isShipped: (path: string) => boolean): Finding[] {
  const [appleIcon] = listHrefs(links, 'apple-touch-icon');
  return [
    ...(listHrefs(links, 'manifest').length > 0
      ? []
      : [{ why: 'index.html does not link the manifest' }]),
    ...listHrefs(links, 'icon')
      .filter((href) => !isShipped(href))
      .map((href) => ({ why: `favicon points at ${href}, which is not beside the manifest` })),
    ...(appleIcon === undefined || appleIcon === ''
      ? [{ why: 'index.html has no apple-touch-icon, so iOS draws a screenshot of the page' }]
      : []),
    ...(appleIcon && !isShipped(appleIcon)
      ? [{ why: `apple-touch-icon points at ${appleIcon}, which is not beside the manifest` }]
      : []),
  ];
}

function judgeManifest(manifest: string, { has, read }: Repository) {
  const publicFolder = dirname(manifest);
  const page = `${dirname(publicFolder)}/index.html`;
  const isShipped = (path: string): boolean => path !== '' && has(`${publicFolder}${path}`);
  const iconFindings = listIconFindings(readIcons(read(manifest)), isShipped);
  if (!has(page)) return judgeFindings([...iconFindings, { why: `ships with no ${page}` }]);
  const links = listTagMentions(read(page), 'link').flatMap(({ attributes }) => attributes ?? []);
  if (links.length < listTagMentions(read(page), 'link').length) {
    return declareUnreadable(`${page} has a link tag no HTML parser finds`);
  }
  return judgeFindings([...iconFindings, ...listPageFindings(links, isShipped)]);
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. apps\/[^/]+\/site\//u,
  subjects: ({ list }) =>
    list(/^apps\/[^/]+\/site\/(?:.+\/)?[^/]+\.webmanifest$/u).map((at) => ({ at })),
  isTouched: ({ at }, { paths }) => {
    const site = at.split('/', 3).join('/');
    return [...paths].some((path) => path.startsWith(`${site}/`));
  },
  judge: ({ at }, repository) => judgeManifest(at, repository),
  advice:
    'A manifest that names a file which is not there installs a grey square, and nothing else notices. Fix the path or ship the icon.',
});
