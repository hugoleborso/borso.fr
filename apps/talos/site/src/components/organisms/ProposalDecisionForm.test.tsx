// @vitest-environment jsdom
import { MAXIMUM_DECISION_COMMENT_LENGTH } from '@domain/proposal.core';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import type { DecisionPayload } from './proposal-board.core';
import { ProposalDecisionForm } from './ProposalDecisionForm';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const OPTIONS = ['mardi', 'jeudi', 'pas cette semaine'];

// @FollowsBlueprint test-component-render
describe('ProposalDecisionForm', () => {
  let container: HTMLDivElement;
  let root: Root;
  let decided: DecisionPayload[];

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    decided = [];
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function renderForm(options: readonly string[]): void {
    act(() => {
      root.render(
        <ProposalDecisionForm
          slug="2026-11-15-course"
          tabs={[{ value: 'why', label: 'Pourquoi', content: <p>La raison</p> }]}
          options={options}
          pageTitles={{ 'p/berenice': 'Bérénice Castelnau' }}
          isPending={false}
          startsCommenting={false}
          onDecided={(payload) => decided.push(payload)}
        />,
      );
    });
  }

  function readButtonLabels(): string[] {
    return [...container.querySelectorAll('button')].map(
      (button) => button.getAttribute('aria-label') ?? button.textContent,
    );
  }

  async function clickButton(label: string): Promise<void> {
    const button = [...container.querySelectorAll('button')].find(
      (candidate) => candidate.textContent === label,
    );
    await act(async () => {
      button?.click();
      await Promise.resolve();
    });
  }

  it('shows one button per option in the agent order, with Refuse and Comment and no Accept', async () => {
    renderForm(OPTIONS);
    expect(readButtonLabels()).toEqual(['Pourquoi', 'Choix', 'Commenter', 'Refuser']);
    await clickButton('Choix');
    expect(readButtonLabels()).toEqual([
      'Pourquoi',
      'Choix',
      'mardi',
      'jeudi',
      'pas cette semaine',
      'Commenter',
      'Refuser',
    ]);
  });

  it('puts the comment field in place of the tab content, and a tab closes it', async () => {
    renderForm(OPTIONS);
    expect(container.textContent).toContain('La raison');
    act(() => {
      container.querySelector<HTMLButtonElement>('button[aria-label="Commenter"]')?.click();
    });
    expect(container.querySelector('textarea')).not.toBeNull();
    expect(container.textContent).not.toContain('La raison');
    await clickButton('Pourquoi');
    expect(container.querySelector('textarea')).toBeNull();
    expect(container.textContent).toContain('La raison');
  });

  it('sends the tapped option as an acceptance, with the comment typed', async () => {
    renderForm(OPTIONS);
    act(() => {
      container.querySelector<HTMLButtonElement>('button[aria-label="Commenter"]')?.click();
    });
    await userEvent.type(container.querySelector('textarea') ?? container, '  le soir ');
    await clickButton('Choix');
    await clickButton('jeudi');
    expect(decided).toEqual([{ decision: 'acceptee', option: 'jeudi', comment: 'le soir' }]);
  });

  it('names the page an option links to, and sends the option as it is stored', async () => {
    renderForm(['Écrire à [[p/berenice]]', 'Attendre']);
    await clickButton('Choix');
    await clickButton('Écrire à Bérénice Castelnau');
    expect(decided).toEqual([{ decision: 'acceptee', option: 'Écrire à [[p/berenice]]' }]);
  });

  it('refuses without an option', async () => {
    renderForm(OPTIONS);
    await clickButton('Refuser');
    expect(decided).toEqual([{ decision: 'refusee' }]);
  });

  it('keeps Accept, Refuse and Comment on a proposal without options', async () => {
    renderForm([]);
    expect(readButtonLabels()).toEqual(['Commenter', 'Refuser', 'Accepter']);
    await clickButton('Accepter');
    expect(decided).toEqual([{ decision: 'acceptee' }]);
  });

  it('names the comment the API would refuse, and sends no decision', async () => {
    renderForm(OPTIONS);
    act(() => {
      container.querySelector<HTMLButtonElement>('button[aria-label="Commenter"]')?.click();
    });
    const comment = container.querySelector('textarea');
    await userEvent.click(comment ?? container);
    await userEvent.paste('x'.repeat(MAXIMUM_DECISION_COMMENT_LENGTH + 1));
    await clickButton('Refuser');
    await vi.waitFor(() =>
      expect(comment?.validationMessage).toMatch(/^At most 2.000 characters$/u),
    );
    expect(decided).toEqual([]);
  });
});
