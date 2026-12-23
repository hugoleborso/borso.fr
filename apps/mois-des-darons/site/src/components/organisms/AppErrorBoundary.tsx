/** @Feature shell */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { reportRenderFailure } from '../../observability/error-reporting.adapter';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { PegboardPage } from '../atoms/PegboardPage';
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
    <PegboardPage>
      <EmptyState icon="hammer" title={t('crash.title')}>
        <Button
          onClick={() => {
            window.location.reload();
          }}
        >
          <Icon name="retry" />
          {t('crash.reload')}
        </Button>
      </EmptyState>
    </PegboardPage>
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
