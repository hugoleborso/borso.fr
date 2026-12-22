import { useTranslation } from 'react-i18next';
import type { CoachAdvice } from '@/coach/coach-advice.core';
import type { CoachCharacterId } from '@/coach/coach-character.core';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';
import { Button } from '@/components/atoms/Button';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import type { ComponentByFlag } from '@/lib/componentTable.types';

interface GamesLinkProps {
  onOpenGames: () => void;
}

interface CoachHeroProps extends GamesLinkProps {
  characterId: CoachCharacterId;
  advice: CoachAdvice;
  goalPercent: number;
}

function GamesLink({ onOpenGames }: GamesLinkProps) {
  const { t } = useTranslation();
  return <Button label={t('coach.home.see-games')} variant="quiet" onActivate={onOpenGames} />;
}

const LINK_BY_GAMES_ADVICE: ComponentByFlag<GamesLinkProps> = {
  true: GamesLink,
  false: EmptySlot,
};

// @FollowsBlueprint molecule-presentational
export function CoachHero({ characterId, advice, goalPercent, onOpenGames }: CoachHeroProps) {
  const { t } = useTranslation();
  const Link = LINK_BY_GAMES_ADVICE[`${advice.action.kind === 'games'}`];
  return (
    <section className="flex items-center gap-3">
      <div className="w-36 shrink-0 roomy:w-44">
        <CoachAvatar characterId={characterId} mood={advice.mood} goalPercent={goalPercent} />
      </div>
      <div
        key={advice.textKey}
        className="flex flex-col items-start flex-1 min-w-0 px-4 py-3 rounded-card border-(length:--border-card) border-card-edge bg-card text-on-card shadow-card animate-build-in"
      >
        <p className="font-bold leading-snug text-pretty">{t(advice.textKey, advice.values)}</p>
        <Link onOpenGames={onOpenGames} />
      </div>
    </section>
  );
}
