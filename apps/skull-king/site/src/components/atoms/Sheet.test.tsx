// @vitest-environment jsdom
import { prepareStage } from '@site/lib/screen-stage.test-utils';
import { describe, expect, it, vi } from 'vitest';
import { Sheet } from './Sheet';

const stage = prepareStage();

describe('Sheet', () => {
  it('sets the text colour of the app, which a dialog does not inherit', () => {
    stage.show(
      <Sheet label="Compte" closeLabel="Fermer" onClose={vi.fn()}>
        Manche 1
      </Sheet>,
    );
    expect(document.querySelector('dialog')?.classList).toContain('text-text');
  });
});
