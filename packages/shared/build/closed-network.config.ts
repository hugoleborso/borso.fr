import type { ViteUserConfig } from 'vitest/config';
import './closed-network.setup.js';

const GUARD = 'closed-network.setup.js';
const CLOSES_THE_NETWORK = `--import=${new URL(GUARD, import.meta.url).href}`;

export function closedNetwork(): { readonly NODE_OPTIONS: string } {
  const { NODE_OPTIONS = '' } = process.env;
  const isClosed = NODE_OPTIONS.includes(GUARD);
  return { NODE_OPTIONS: isClosed ? NODE_OPTIONS : `${NODE_OPTIONS} ${CLOSES_THE_NETWORK}`.trim() };
}

export function defineTestConfig(config: ViteUserConfig): ViteUserConfig {
  return { ...config, test: { ...config.test, env: { ...config.test?.env, ...closedNetwork() } } };
}
