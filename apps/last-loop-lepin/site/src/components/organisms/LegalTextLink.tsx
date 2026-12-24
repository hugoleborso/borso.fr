import { type ReactNode, useState } from 'react';
import { Show } from '../atoms/Show';
import { TextLink } from '../atoms/TextLink';
import type { TextLinkLook } from '../atoms/text-link-styles';
import { type LegalDocument, LegalTextViewer } from './LegalTextViewer';

const PATH_BY_DOCUMENT: Readonly<Record<LegalDocument, string>> = {
  waiver: '/reglement',
  privacy: '/confidentialite',
};

interface LegalTextLinkProps {
  readonly document: LegalDocument;
  readonly look?: TextLinkLook;
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function LegalTextLink({ document, look, children }: LegalTextLinkProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <TextLink
        href={PATH_BY_DOCUMENT[document]}
        look={look}
        onFollow={() => {
          setIsOpen(true);
        }}
      >
        {children}
      </TextLink>
      <Show when={isOpen}>
        <LegalTextViewer
          document={document}
          onClose={() => {
            setIsOpen(false);
          }}
        />
      </Show>
    </>
  );
}
