// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ListGroup } from './ListGroup';

// @FollowsBlueprint test-component-render
describe('ListGroup', () => {
  afterEach(cleanup);

  it('sticks an opaque title above its own rows, and ends with them so the next one pushes it', () => {
    render(
      <ul>
        <ListGroup title="Aujourd'hui">
          <li>Appeler la banque</li>
        </ListGroup>
        <ListGroup title="Cette semaine">
          <li>Relire le contrat</li>
        </ListGroup>
      </ul>,
    );
    const title = screen.getByRole('heading', { name: "Aujourd'hui" });
    expect(title.className.split(' ')).toEqual(
      expect.arrayContaining(['sticky', 'top-0', 'z-10', 'bg-sunk']),
    );
    const group = title.parentElement;
    expect(group?.contains(screen.getByText('Appeler la banque'))).toBe(true);
    expect(group?.contains(screen.getByText('Relire le contrat'))).toBe(false);
  });
});
