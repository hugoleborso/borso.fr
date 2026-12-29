/** @Feature shell */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { reportRenderFailure } from '@borso/shared/observability/browser-reporting';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { EmptyState } from '../molecules/EmptyState';

interface AppErrorBoundaryProps {
  readonly children: ReactNode;
}

interface AppErrorBoundaryState {
  readonly hasFailed: boolean;
}

function CrashScreen() {
  const { t } = useTranslation();
  return (
    <main className="flex min-h-svh flex-col">
      <EmptyState icon="sleep" title={t('crash.title')}>
        <Button
          onClick={() => {
            window.location.reload();
          }}
        >
          <Icon name="retry" />
          {t('crash.reload')}
        </Button>
      </EmptyState>
    </main>
  );
}

// @FollowsBlueprint organism-error-boundary
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  override state: AppErrorBoundaryState = { hasFailed: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasFailed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    reportRenderFailure(error, info.componentStack);
  }

  override render(): ReactNode {
    return this.state.hasFailed ? <CrashScreen /> : this.props.children;
  }
}
