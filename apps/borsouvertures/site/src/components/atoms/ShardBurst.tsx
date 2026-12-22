import type { CSSProperties } from 'react';
import { listShards } from './shards.core';

type ShardPath = CSSProperties & Record<`--shard-${string}`, string>;

interface ShardBurstProps {
  count: number;
  reachPixels: number;
  duration?: string;
}

const SHARD_CLASS = 'absolute size-4 rounded-shard animate-shard-out motion-reduce:hidden';

const SHARD_CLASSES = [
  SHARD_CLASS + ' bg-points',
  SHARD_CLASS + ' bg-verdict-right',
  SHARD_CLASS + ' bg-combo-warm',
  SHARD_CLASS + ' bg-combo-blazing',
];

// @FollowsBlueprint atom-plain
export function ShardBurst({
  count,
  reachPixels,
  duration = 'var(--motion-burst)',
}: ShardBurstProps) {
  return (
    <span aria-hidden="true" className="absolute left-1/2 top-1/2 z-20 pointer-events-none">
      {listShards(count, reachPixels, SHARD_CLASSES.length).map((shard) => {
        const path: ShardPath = {
          animationDuration: duration,
          '--shard-x': shard.shiftX,
          '--shard-y': shard.shiftY,
          '--shard-turn': shard.turn,
        };
        return <span key={shard.id} className={SHARD_CLASSES[shard.toneIndex]} style={path} />;
      })}
    </span>
  );
}
