import type { JSX, ReactNode } from 'react';
import { Sheet } from './Sheet';

export interface TextViewerSheetProps {
  readonly name: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function TextViewerSheet({ name, onClose, children }: TextViewerSheetProps): JSX.Element {
  return (
    <Sheet title={name} label={name} size="full" isTextViewer onClose={onClose}>
      {children}
    </Sheet>
  );
}
