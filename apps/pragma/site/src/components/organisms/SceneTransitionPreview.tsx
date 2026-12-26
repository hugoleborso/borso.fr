/** @Feature setlists */

import type { JSX, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import type { SceneTransition } from '../../routes/setlists/scene-transition.core';
import { composeClassName } from '../atoms/class-name.utils';
import { RecordName } from '../atoms/RecordName';
import { Icon } from '../atoms/Icon';
import { SceneTransitionLineup } from '../molecules/SceneTransitionLineup';

export type SceneTransitionLayout = 'strip' | 'card';

export interface SceneTransitionPreviewProps {
  readonly layout: SceneTransitionLayout;
  readonly nextTitle: string;
  readonly nextTonality: string | null;
  readonly transition: SceneTransition | null;
  readonly note: string;
  readonly onOpen?: () => void;
  readonly cardRef?: Ref<HTMLElement>;
  readonly className?: string;
}

const TITLE_CLASS_BY_LAYOUT = {
  strip: 'text-meta font-medium',
  card: 'font-display text-title',
} as const satisfies Readonly<Record<SceneTransitionLayout, string>>;

function PreviewBody({
  layout,
  nextTitle,
  nextTonality,
  transition,
  note,
}: Omit<SceneTransitionPreviewProps, 'onOpen' | 'cardRef' | 'className'>): JSX.Element {
  const { t } = useTranslation();
  const isRisky = transition?.isRisky === true;
  return (
    <>
      <span className="flex min-w-0 items-center gap-2">
        <Icon name="arrowR" className="shrink-0 text-stage-ink-dim" />
        <span className="shrink-0 text-label tracking-[0.18em] uppercase text-stage-ink-dim">
          {t('scene.transitionThen')}
        </span>
        <span className={composeClassName('min-w-0 break-words', TITLE_CLASS_BY_LAYOUT[layout])}>
          {nextTitle}
        </span>
        {nextTonality === null ? null : (
          <span className="shrink-0 font-mono text-meta text-stage-ink-dim">{nextTonality}</span>
        )}
      </span>
      {isRisky ? (
        <span className="flex items-center gap-1.5 text-stage-warn" data-transition-risky>
          <Icon name="warn" />
          <span className="text-label font-semibold tracking-wider uppercase">
            {t('setlist.transitionRisky')}
          </span>
        </span>
      ) : null}
      {transition === null ? null : <SceneTransitionLineup members={transition.members} />}
      {note === '' ? null : (
        <span className="block whitespace-pre-wrap font-display text-body italic text-stage-ink">
          {note}
        </span>
      )}
    </>
  );
}

function StripLine({
  nextTitle,
  nextTonality,
  transition,
}: Pick<SceneTransitionPreviewProps, 'nextTitle' | 'nextTonality' | 'transition'>): JSX.Element {
  const { t } = useTranslation();
  const isRisky = transition?.isRisky === true;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Icon name="arrowR" className="shrink-0 text-stage-ink-dim" />
      <span className="shrink-0 text-label tracking-[0.18em] uppercase text-stage-ink-dim">
        {t('scene.transitionThen')}
      </span>
      <RecordName name={nextTitle} keptLines="one" className="text-meta font-medium" />
      {nextTonality === null ? null : (
        <span className="shrink-0 font-mono text-meta text-stage-ink-dim">{nextTonality}</span>
      )}
      {isRisky ? (
        <Icon name="warn" className="shrink-0 text-stage-warn" data-transition-risky />
      ) : null}
    </span>
  );
}

// @FollowsBlueprint organism-presentational
export function SceneTransitionPreview(props: SceneTransitionPreviewProps): JSX.Element {
  const { t } = useTranslation();
  const { layout, onOpen, cardRef, className, ...body } = props;
  if (layout === 'strip') {
    return (
      // eslint-disable-next-line borso/no-raw-interactive-element -- a full-width stage strip in the scene's own dark tokens, not one of the app's Button variants
      <button
        type="button"
        onClick={onOpen}
        aria-label={t('scene.transitionOpen', { title: body.nextTitle })}
        className="scheme-dark shrink-0 flex w-full items-center border-0 border-t border-stage-line bg-stage-hover px-4 py-2 text-left text-stage-ink focus-visible:outline-stage-focus sm:px-8"
      >
        <StripLine {...body} />
      </button>
    );
  }
  return (
    <section
      ref={cardRef}
      aria-label={t('scene.transitionCard', { title: body.nextTitle })}
      className={composeClassName(
        'scheme-dark flex flex-col gap-3 rounded-md border border-stage-line bg-stage-bg p-4 font-sans text-stage-ink',
        className,
      )}
    >
      <PreviewBody layout={layout} {...body} />
    </section>
  );
}
