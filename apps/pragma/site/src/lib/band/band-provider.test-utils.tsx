import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type JSX, type ReactNode, useCallback, useSyncExternalStore } from 'react';
import { forgetSessionMember, rememberSessionMember } from '../session-marker.adapter';
import {
  dismissBandRefusal,
  onBandStatusChange,
  readBandStatus,
  startBand,
  stopBand,
} from './band.setup';
import { readBandRefusals } from './told-refusals.store';

const SIGNED_IN_MEMBER_ID = 'member-1';

interface BandProviderProps {
  readonly client: QueryClient;
  readonly memberId?: string;
  readonly isSendingChanges?: boolean;
  readonly children?: ReactNode;
}

export function BandProvider({
  client,
  memberId = SIGNED_IN_MEMBER_ID,
  isSendingChanges = false,
  children,
}: BandProviderProps): JSX.Element {
  const openBand = useCallback(
    (onChange: () => void) => {
      const stopListening = onBandStatusChange(onChange);
      if (isSendingChanges) rememberSessionMember(memberId);
      void startBand(client, memberId);
      return () => {
        stopListening();
        for (const { key } of readBandRefusals()) dismissBandRefusal(key);
        stopBand();
        if (isSendingChanges) forgetSessionMember();
      };
    },
    [client, memberId, isSendingChanges],
  );
  const isStarted = useSyncExternalStore(openBand, readBandStatus) === 'started';
  return <QueryClientProvider client={client}>{isStarted ? children : null}</QueryClientProvider>;
}
