import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TextViewer } from '../molecules/TextViewer';
import { PrivacyText } from './PrivacyText';
import { WaiverText } from './WaiverText';

export type LegalDocument = 'waiver' | 'privacy';

const TITLE_KEY_BY_DOCUMENT = {
  waiver: 'waiver.title',
  privacy: 'privacy.title',
} as const satisfies Readonly<Record<LegalDocument, string>>;

const TEXT_BY_DOCUMENT: Readonly<Record<LegalDocument, () => ReactNode>> = {
  waiver: () => <WaiverText />,
  privacy: () => <PrivacyText />,
};

interface LegalTextViewerProps {
  readonly document: LegalDocument;
  readonly onClose: () => void;
}

// @FollowsBlueprint component-lookup-table
export function LegalTextViewer({ document, onClose }: LegalTextViewerProps) {
  const { t } = useTranslation();
  return (
    <TextViewer title={t(TITLE_KEY_BY_DOCUMENT[document])} onClose={onClose}>
      {TEXT_BY_DOCUMENT[document]()}
    </TextViewer>
  );
}
