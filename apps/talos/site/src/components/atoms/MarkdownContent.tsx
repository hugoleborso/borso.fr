import type { JSX, MouseEvent } from 'react';

export interface MarkdownContentProps {
  readonly html: string;
  readonly onClick?: (event: MouseEvent<HTMLDivElement>) => void;
}

const PROSE_CLASS =
  'text-prose in-data-text-viewer:text-reading text-ink-soft wrap-anywhere [&>:first-child]:mt-0 [&>:last-child]:mb-0 ' +
  '[&_:is(h1,h2,h3)]:text-ink [&_:is(h1,h2,h3)]:text-balance ' +
  '[&_h1]:text-focus [&_h1]:mt-8 [&_h1]:mb-3 ' +
  '[&_h2]:text-prose-heading [&_h2]:font-bold [&_h2]:mt-7 [&_h2]:mb-2 ' +
  '[&_h3]:text-heading [&_h3]:mt-5 [&_h3]:mb-1 ' +
  '[&_p]:my-3 [&_:is(ul,ol)]:my-3 [&_:is(ul,ol)]:p-0 [&_:is(ul,ol)]:list-none [&_li_:is(ul,ol)]:my-2 ' +
  '[&_li]:relative [&_li]:my-2 [&_ul>li]:pl-5 ' +
  '[&_ul>li]:before:absolute [&_ul>li]:before:left-0.5 [&_ul>li]:before:top-[calc(0.5lh-3.5px)] [&_ul>li]:before:size-[7px] [&_ul>li]:before:rounded-full [&_ul>li]:before:border-[1.5px] [&_ul>li]:before:border-patina [&_ul>li]:before:bg-patina ' +
  '[&_li_ul>li]:before:bg-transparent ' +
  '[&_ol]:pl-6 [&_ol]:list-decimal [&_ol>li]:pl-1 [&_ol>li]:marker:font-semibold [&_ol>li]:marker:text-patina ' +
  '[&_ul>li:has(>input)]:pl-7 [&_li:has(>input)]:before:hidden ' +
  '[&_li>input]:absolute [&_li>input]:left-0 [&_li>input]:top-[calc(0.5lh-9px)] [&_li>input]:m-0 [&_li>input]:size-[18px] [&_li>input]:appearance-none [&_li>input]:rounded-full [&_li>input]:border-2 [&_li>input]:border-line-strong [&_li>input:checked]:bg-line-strong ' +
  '[&_li:has(>input:checked)]:line-through [&_li:has(>input:checked)]:text-ink-muted ' +
  '[&_a]:text-patina [&_a]:underline [&_a]:underline-offset-3 ' +
  '[&_strong]:font-bold [&_strong]:text-ink [&_em]:italic ' +
  '[&_code]:font-mono [&_code]:text-mono-sm [&_code]:bg-sunk [&_code]:rounded-sm [&_code]:px-1 ' +
  '[&_pre>code]:p-0 [&_pre]:bg-sunk [&_pre]:rounded-md [&_pre]:p-3 [&_pre]:overflow-x-auto not-in-data-text-viewer:[&_pre]:whitespace-pre-wrap ' +
  '[&_blockquote]:my-4 [&_blockquote]:mx-0 [&_blockquote]:px-4 [&_blockquote]:py-3 [&_blockquote]:rounded-md [&_blockquote]:bg-patina-soft [&_blockquote]:text-ink [&_blockquote>:first-child]:mt-0 [&_blockquote>:last-child]:mb-0 ' +
  '[&_hr]:border-0 [&_hr]:border-t [&_hr]:border-line [&_hr]:my-7 ' +
  '[&_table]:block [&_table]:wrap-break-word [&_table[data-too-wide]]:wrap-anywhere [&_table]:overflow-x-auto [&_table]:text-body-sm [&_table]:my-4 ' +
  '[&_th]:text-left [&_th]:font-bold [&_th]:text-ink [&_th]:pl-0 [&_th]:pr-5 [&_th]:py-1.5 [&_th]:border-b [&_th]:border-line-strong ' +
  '[&_td]:pl-0 [&_td]:pr-5 [&_td]:py-1.5 [&_td]:border-b [&_td]:border-line [&_td]:align-top';

// @FollowsBlueprint atom-plain
export function MarkdownContent({ html, onClick }: MarkdownContentProps): JSX.Element {
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the click only intercepts the anchors inside, which keep their own keyboard behaviour.
    <div className={PROSE_CLASS} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />
  );
}
