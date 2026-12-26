import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { ExternalLink } from '@/components/atoms/ExternalLink';
import { Modal } from '@/components/atoms/Modal';
import type { Idea, IdeaSource } from '@/decks/deck.utils';
import { selectIdeaText } from '@/decks/idea.utils';
import { useIsTextClipped } from '@/lib/clipped-text.hook';

interface IdeaPanelProps {
  idea: Idea | null;
}

const TITLE_KEY_BY_SOURCE = {
  wikipedia: 'review.idea.title',
  'opening-name': 'review.idea.opening-title',
  written: 'review.idea.title',
} as const satisfies Record<IdeaSource | 'written', string>;

// @FollowsBlueprint molecule-local-state
export function IdeaPanel({ idea }: IdeaPanelProps) {
  const { t, i18n } = useTranslation();
  const [shownText, setShownText] = useState<HTMLElement | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const isClipped = useIsTextClipped(shownText);
  const text = idea === null ? t('review.idea.missing') : selectIdeaText(idea, i18n.language);
  const sourceUrl = idea?.sourceUrl;
  const hasMoreToRead = isClipped || sourceUrl !== undefined;
  const title = t(TITLE_KEY_BY_SOURCE[idea?.source ?? 'written']);
  return (
    <section className="flex flex-col gap-1" aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold uppercase tracking-[0.06em] text-ink-muted">{title}</h3>
        {hasMoreToRead ? (
          <div className="relative z-1 -my-3.5 -mr-2">
            <Button
              label={t('review.idea.read-all')}
              variant="quiet"
              onActivate={() => setIsSheetOpen(true)}
            />
          </div>
        ) : null}
      </div>
      <p
        ref={setShownText}
        className="text-base leading-snug portrait:shorter:leading-tight line-clamp-3"
      >
        {text}
      </p>
      {isSheetOpen ? (
        <Modal
          title={title}
          closeLabel={t('review.idea.close')}
          onClose={() => setIsSheetOpen(false)}
        >
          <p className="max-w-[65ch] text-[1.0625rem] leading-relaxed whitespace-pre-line">
            {text}
          </p>
          {sourceUrl === undefined ? null : (
            <ExternalLink href={sourceUrl} label={t('review.idea.wikipedia-credit')} />
          )}
        </Modal>
      ) : null}
    </section>
  );
}
