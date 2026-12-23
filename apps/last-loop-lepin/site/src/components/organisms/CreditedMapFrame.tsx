import { type ReactNode, useState } from 'react';
import { selectLabel } from '../../lib/label.utils';
import { MapCreditButton } from '../atoms/MapCreditButton';

interface CreditedMapFrameProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function CreditedMapFrame({ children }: CreditedMapFrameProps) {
  const [isCreditShown, setIsCreditShown] = useState(false);
  return (
    <div
      className="course-map-frame relative isolate h-full w-full"
      data-credit={selectLabel(isCreditShown, 'shown', 'folded')}
    >
      {children}
      <MapCreditButton
        isShown={isCreditShown}
        onToggle={() => {
          setIsCreditShown(!isCreditShown);
        }}
      />
    </div>
  );
}
