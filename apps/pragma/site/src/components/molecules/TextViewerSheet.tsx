import type { JSX, ReactNode } from 'react';
import { Sheet } from './Sheet';

export interface TextViewerSheetProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/**
 * @Blueprint molecule-text-viewer
 * @BlueprintName Text Viewer
 * @BlueprintUsage Use for a long text a reader opens on purpose, such as notes, a chart or the rules of a game.
 * @BlueprintDescription A full size sheet whose body carries `data-scrolls="text"`, the one mark that lets prose scroll. It holds the text, the controls that act on it and the way out, nothing else. The screen shows the first lines and opens the viewer on a tap. A line that must not wrap slides in its own block inside it.
 */
export function TextViewerSheet({ title, onClose, children }: TextViewerSheetProps): JSX.Element {
  return (
    <Sheet title={title} size="full" isTextViewer onClose={onClose}>
      {children}
    </Sheet>
  );
}
