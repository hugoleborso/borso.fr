import { useState } from 'react';
import { buildCountUp } from '@/lib/motion.setup';

interface CountUpRunProps {
  from: number;
  to: number;
  format: (value: number) => string;
}

interface CountUpProps {
  value: number;
  startFrom?: number;
  format: (value: number) => string;
}

function CountUpRun({ from, to, format }: CountUpRunProps) {
  const [countUp] = useState(() => buildCountUp({ from, to, format }));
  return <span ref={countUp}>{format(to)}</span>;
}

// @FollowsBlueprint atom-plain
export function CountUp({ value, startFrom = value, format }: CountUpProps) {
  const [trail, setTrail] = useState({ from: startFrom, to: value });
  const isNewValue = trail.to !== value;
  if (isNewValue) setTrail({ from: trail.to, to: value });
  return <CountUpRun key={format(trail.to)} from={trail.from} to={trail.to} format={format} />;
}
