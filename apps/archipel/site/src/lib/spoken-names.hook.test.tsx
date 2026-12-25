// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { cleanup, render } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, describe, expect, it } from 'vitest';
import { listHeldAwards } from './held-awards.core';
import { useSpokenAwards, useSpokenTerms } from './spoken-names.hook';

const EVERY_AWARD = { hasLongestRoad: true, hasLargestArmy: true, merchantPoints: 1 };

function Probe() {
  const nameTerms = useSpokenTerms();
  const withAwards = useSpokenAwards();
  const { given, received } = nameTerms({
    give: { wood: 1, brick: 2, cloth: 1 },
    receive: { ore: 3 },
  });
  return (
    <ul>
      <li>{given}</li>
      <li>{received}</li>
      <li>{withAwards('Hugo', listHeldAwards(EVERY_AWARD))}</li>
      <li>{withAwards('Hugo', [])}</li>
    </ul>
  );
}

// @FollowsBlueprint test-hook-probe
describe('the spoken names of cards and awards', () => {
  afterEach(async () => {
    cleanup();
    await i18next.changeLanguage('fr');
  });

  it.each([
    {
      language: 'fr',
      spoken: [
        '1 carte bois, 2 cartes argile et 1 carte tissu',
        '3 cartes minerai',
        'Hugo, route la plus longue, armée la plus puissante, marchand',
        'Hugo',
      ],
    },
    {
      language: 'en',
      spoken: [
        '1 wood card, 2 brick cards, and 1 cloth card',
        '3 ore cards',
        'Hugo, longest road, largest army, merchant',
        'Hugo',
      ],
    },
  ])('counts and lists them in $language', async ({ language, spoken }) => {
    await i18next.changeLanguage(language);
    const { container } = render(<Probe />);
    expect([...container.querySelectorAll('li')].map((line) => line.textContent)).toEqual(spoken);
  });
});
