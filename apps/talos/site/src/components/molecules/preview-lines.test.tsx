// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { DraftRow } from './DraftRow';
import { FocusCandidateCard } from './FocusCandidateCard';
import { HistoryRow } from './HistoryRow';
import { ProposalSwipeCard } from './ProposalSwipeCard';

const PREVIEW = 'Un aperçu assez long pour tenir sur bien plus de deux lignes.';
const DISPLAY_CLASS = /(?:^|\s)(?:block|flex|inline-block)(?:\s|$)/u;

const ROWS: Readonly<Record<string, JSX.Element>> = {
  'a draft': (
    <DraftRow
      href="/drafts/a"
      channelIcon="mail"
      channelLabel="Gmail"
      recipients="Alice"
      preview={PREVIEW}
      onLongPress={() => undefined}
    />
  ),
  'a history row': (
    <HistoryRow href="/history/a" icon="activity" title={PREVIEW} onLongPress={() => undefined} />
  ),
  'a proposal': (
    <ProposalSwipeCard
      labelLine="Action"
      title="Relancer"
      reason={PREVIEW}
      hasChoices={false}
      accessibleName="Accepter"
      refuseLabel="Refuser"
      isWriting={false}
      onTap={() => undefined}
      onSwipeLeft={() => undefined}
      onLongPress={() => undefined}
    />
  ),
  'a focus candidate': (
    <FocusCandidateCard
      title="Livrer"
      why={PREVIEW}
      rank={null}
      horizon=""
      horizonLabel="Échéance"
      onToggle={() => undefined}
      onHorizonChanged={() => undefined}
    />
  ),
};

// @FollowsBlueprint test-component-render
describe('the two-line previews', () => {
  afterEach(cleanup);

  it.each(Object.entries(ROWS))('cuts %s at two lines, no display class undoing it', (_, row) => {
    const { getByText } = render(<MemoryRouter>{row}</MemoryRouter>);
    const { className } = getByText(PREVIEW);
    expect(className).toContain('line-clamp-2');
    expect(className).not.toMatch(DISPLAY_CLASS);
  });
});
