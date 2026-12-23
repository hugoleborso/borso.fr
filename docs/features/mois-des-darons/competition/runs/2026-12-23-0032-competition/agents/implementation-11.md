---
status: question
summary: The wall, the shell and the entrance form are built and tested, and the two pages that show them wait for the operator to choose their mockup.
artifacts:
  - apps/mois-des-darons/site/src/
  - apps/mois-des-darons/domain/
  - apps/mois-des-darons/VOCABULARY.md
next:
  kind: answer-needed
---

## What the slice waits for

`mockup-before-new-screen` refuses `EntrancePage.tsx` and `RootPage.tsx` until the spec links a mockup the operator chose. The spec delegates the direction and says no mockup was chosen. The gate was added because a ratified spec had let a screen be built before he saw one, so the delegation does not answer it.

The mockup is a private Design artifact, https://claude.ai/artifact/8podbjMFpXQstWBE1FuyBc. Its five boards are captures at 375 x 812 px of the real components. The spec does not link it, because that link would turn the gate green before he answers.

Slices 12 to 15 add screens too. One link in the spec passes the gate for all of them, so their mockups need his choice as well, and the gate will not ask.

## The two fonts are not installed

`tokens.css` names Geist and JetBrains Mono, and no package brings them yet, so the text falls back to system fonts. Declaring `@fontsource-variable/geist` and `@fontsource-variable/jetbrains-mono` here makes the commit gate `dependency-catalog` ask for both versions in `pnpm-workspace.yaml`, with `catalog:` in `apps/pragma/package.json` too. The brief says not to change pragma, so nothing was moved. The version stays 5.3.0 and pragma's build would read the same files. The mockup was captured with both fonts.

## Once he has chosen

1. Link the mockup in the Designer line of `spec.md`.
2. Add the two pages below, with `RootPage` rendered in `main.tsx` in place of the plain `h1`, and drop the key `app.name`.
3. Install the two fonts and import their `index.css` in `main.tsx`.
4. Add the test of `RootPage`: waiting, failure with a retry, visitor, member.

They were written in `site/src/routes/` before the gate fired, then taken out of the branch. They have only run in a scratch page that imports the real components.

`site/src/routes/EntrancePage.tsx`:

```tsx
import type { CompetitionPhase } from '@domain/competition.types';
import { PegboardPage } from '../components/atoms/PegboardPage';
import { Wordmark } from '../components/molecules/Wordmark';
import { EntranceForm } from '../components/organisms/EntranceForm';

interface EntrancePageProps {
  readonly phase: CompetitionPhase;
}

// @FollowsBlueprint route-one-screen-at-a-time
export function EntrancePage({ phase }: EntrancePageProps) {
  return (
    <PegboardPage>
      <Wordmark />
      <EntranceForm phase={phase} />
    </PegboardPage>
  );
}
```

`site/src/routes/RootPage.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { Button } from '../components/atoms/Button';
import { Icon, type IconName } from '../components/atoms/Icon';
import { PegboardPage } from '../components/atoms/PegboardPage';
import { EmptyState } from '../components/molecules/EmptyState';
import { Wordmark } from '../components/molecules/Wordmark';
import { AppShell } from '../components/organisms/AppShell';
import type { ScreenName } from '../lib/navigation.core';
import { usePlace } from '../lib/navigation.store';
import { useMe } from '../lib/queries/account.queries';
import { selectRefusalLabelKey } from '../lib/refusal-label.core';
import { EntrancePage } from './EntrancePage';

const ICON_BY_SCREEN: Readonly<Record<ScreenName, IconName>> = {
  standings: 'standings',
  tasks: 'tasks',
  declare: 'stamp',
  feed: 'feed',
  me: 'member',
  assistant: 'wrench',
};

// @FollowsBlueprint route-one-screen-at-a-time
export function RootPage() {
  const { t } = useTranslation();
  const place = usePlace();
  const session = useMe();

  if (session.data === undefined) {
    return (
      <PegboardPage isBusy={session.isPending}>
        <Wordmark />
        {session.error === null ? null : (
          <EmptyState icon="hammer" title={t(selectRefusalLabelKey(session.error))}>
            <Button
              onClick={() => {
                void session.refetch();
              }}
            >
              <Icon name="retry" />
              {t('common.retry')}
            </Button>
          </EmptyState>
        )}
      </PegboardPage>
    );
  }

  const { member, competition } = session.data;
  if (member === null) return <EntrancePage phase={competition.phase} />;

  return (
    <AppShell screen={place.screen} phase={competition.phase} member={member}>
      <EmptyState icon={ICON_BY_SCREEN[place.screen]} title={t('screen.not-built')} />
    </AppShell>
  );
}
```

## For the next slices

- `AppShell` takes the screen, the phase, the member and the content. `navigateTo` adds a history entry, `replaceWith` does not.
- A refusal code becomes a sentence through `selectRefusalLabelKey`. Its test fails when a code has no text.
- `StampMark`, `Sheet`, `SegmentedChoice`, `Portrait` and `EmptyState` are ready for the screens.
- Signing out and a session that ends are left to slice 15.

## Choices, for the pull request

- The entrance opens on the creation of an account.
- The goal starts empty. Its hint says it can change until 1 January, or that it is final once the month has begun.
- Once the month is over the bar loses « C'est fait » and « Classement » becomes « Palmarès ».
- The rule of a pseudo and the refusal codes moved to `domain/`, because the site and the API both read them.

## Differences from the plan's file list

- `SegmentedChoice` is an atom, since it holds no other component.
- Added `PaperPanel`, `Wordmark`, `portrait-initial.core.ts`, `api-address.core.ts` and `modal-dialog.adapter.ts`.

## Checks

Types, core tests with 100% coverage on the gated files, the whole back-end suite on Postgres and the site build pass. In the scratch page at 375 x 812 px nothing scrolled, and sign-up, sign-in, a refused password, the back button and the end of the month worked against the local API. `impeccable detect` found nothing. Mutation tests, reduced motion in a browser and a contrast measure were not run.
