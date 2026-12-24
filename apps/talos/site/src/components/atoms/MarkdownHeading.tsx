import type { JSX, MouseEvent } from 'react';

export interface MarkdownHeadingProps {
  readonly html: string;
  readonly onClick: (event: MouseEvent<HTMLHeadingElement>) => void;
}

// @FollowsBlueprint atom-plain
export function MarkdownHeading({ html, onClick }: MarkdownHeadingProps): JSX.Element {
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the click only intercepts the anchors inside, which keep their own keyboard behaviour.
    <h1
      className="m-0 text-heading in-data-text-viewer:text-reading text-ink wrap-anywhere [&_a]:text-patina [&_a]:underline [&_a]:underline-offset-2"
      onClick={onClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
