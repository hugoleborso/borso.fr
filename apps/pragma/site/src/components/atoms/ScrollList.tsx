import type { JSX, ReactNode } from 'react';
import { composeClassName } from './class-name.utils';

export interface ScrollListProps {
  readonly label?: string;
  readonly className?: string;
  readonly children: ReactNode;
  readonly isOrdered?: boolean;
  readonly isMovedByPage?: boolean;
  readonly isSideways?: boolean;
}

/**
 * @Blueprint atom-scroll-list
 * @BlueprintName Scrolling List
 * @BlueprintUsage Use for one list of the same elements that may outgrow its screen or its sheet, the only place where a screen scrolls.
 * @BlueprintDescription Renders the list element itself with `data-scrolls="list"`, and the shared style sheet gives the scroll to the mark, so no class can add or remove it. The parent gives it a bounded height, a flex column whose other children do not shrink. `isMovedByPage` says that the page scrolls for the list, on a screen whose bars stay pinned, and the screen walk then checks that everything but the list fits. `isSideways` turns the scroll along the row. An organism composes this atom and never writes the mark.
 */
export function ScrollList({
  label,
  className,
  children,
  isOrdered = false,
  isMovedByPage = false,
  isSideways = false,
}: ScrollListProps): JSX.Element {
  const List = isOrdered ? 'ol' : 'ul';
  return (
    <List
      data-scrolls="list"
      data-scrolls-with-page={isMovedByPage ? true : undefined}
      data-scrolls-sideways={isSideways ? true : undefined}
      aria-label={label}
      className={composeClassName(
        'm-0 list-none p-0',
        isMovedByPage ? null : 'min-h-0 overscroll-contain',
        className,
      )}
    >
      {children}
    </List>
  );
}
