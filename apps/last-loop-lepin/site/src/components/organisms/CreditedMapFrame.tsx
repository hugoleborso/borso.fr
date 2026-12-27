import { type ReactNode, useId, useRef, useState } from 'react';
import { selectLabel } from '../../lib/label.utils';
import { MapCreditButton } from '../atoms/MapCreditButton';

interface CreditedMapFrameProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function CreditedMapFrame({ children }: CreditedMapFrameProps) {
  const [isCreditShown, setIsCreditShown] = useState(false);
  const creditId = useId();
  const frame = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={frame}
      className="course-map-frame relative isolate h-full w-full"
      data-credit={selectLabel(isCreditShown, 'shown', 'folded')}
    >
      {children}
      <MapCreditButton
        isShown={isCreditShown}
        creditId={creditId}
        onToggle={() => {
          frame.current
            ?.querySelector('.leaflet-control-attribution')
            ?.setAttribute('id', creditId);
          setIsCreditShown(!isCreditShown);
        }}
      />
    </div>
  );
}
