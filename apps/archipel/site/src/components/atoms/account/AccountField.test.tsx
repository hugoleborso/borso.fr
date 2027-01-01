// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { Mail } from 'lucide-react';
import { afterEach, describe, expect, it } from 'vitest';
import { AccountField } from './AccountField';

function listWellClasses(): readonly string[] {
  return screen.getByRole('textbox').parentElement?.className.split(' ') ?? [];
}

// @FollowsBlueprint test-component-render
describe('AccountField', () => {
  afterEach(cleanup);

  it('keeps a long address as far from the curved end as the icon is from the other one', () => {
    render(<AccountField label="E-mail" name="email" icon={Mail} autoComplete="email" />);
    expect(listWellClasses()).toEqual(expect.arrayContaining(['pl-4', 'pr-4']));
  });

  it('leaves that end to the button a field carries', () => {
    render(
      <AccountField
        label="E-mail"
        name="email"
        icon={Mail}
        autoComplete="email"
        trailing={<button type="button" />}
      />,
    );
    expect(listWellClasses()).toContain('pr-0.5');
    expect(listWellClasses()).not.toContain('pr-4');
  });

  it('stops an address at the longest one the API takes, and no other field', () => {
    render(<AccountField label="E-mail" name="email" type="email" icon={Mail} autoComplete="" />);
    render(<AccountField label="Pseudo" name="nickname" icon={Mail} autoComplete="" />);
    expect(screen.getByLabelText('E-mail').getAttribute('maxlength')).toBe('254');
    expect(screen.getByLabelText('Pseudo').getAttribute('maxlength')).toBeNull();
  });
});
