import type { ComponentType, ReactNode } from 'react';

export type ScrollKind = 'list' | 'text' | 'field' | 'short-phone';

export const SHORT_PHONE_HEIGHT_PX = 667;

export interface ScrollListProps {
  readonly label?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export interface TextViewerProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

export interface SheetProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

export interface AbsentComponent {
  readonly absentBecause: string;
}

export interface DesignSystem {
  readonly ScrollList: ComponentType<ScrollListProps>;
  readonly TextViewer: ComponentType<TextViewerProps> | AbsentComponent;
  readonly Sheet: ComponentType<SheetProps> | AbsentComponent;
}
