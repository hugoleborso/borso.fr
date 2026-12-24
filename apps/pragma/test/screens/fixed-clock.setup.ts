import { vi } from 'vitest';
import { TODAY } from './band.fixture';

vi.useFakeTimers({ toFake: ['Date'], now: new Date(TODAY) });
