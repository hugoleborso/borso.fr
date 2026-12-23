interface FakeFailures {
  readonly open?: DOMException | 'unnamed';
  readonly read?: DOMException | 'unnamed';
  readonly write?: DOMException | 'unnamed';
  readonly writeEnds?: 'error' | 'abort';
}

export interface FakeRecordDatabase {
  readonly rows: Map<string, unknown>;
  readonly createdStores: string[];
  readonly openings: string[];
  readonly fail: (failures: FakeFailures) => void;
  readonly goSilent: () => void;
  readonly answerAgain: () => void;
  readonly open: (name: string, version: number) => FakeRequest<FakeConnection>;
}

class FailingTarget extends EventTarget {
  error: DOMException | null = null;
  failWith(error: DOMException): void {
    this.error = error;
  }
}

class FakeRequest<Result> extends FailingTarget {
  readonly result: Result;
  constructor(result: Result) {
    super();
    this.result = result;
  }
}

interface FakeStore {
  readonly put: (record: unknown) => void;
  readonly delete: (key: string) => void;
  readonly getAll: () => FakeRequest<unknown[]>;
}

class FakeTransaction extends FailingTarget {
  readonly objectStore: () => FakeStore;
  constructor(store: FakeStore) {
    super();
    this.objectStore = () => store;
  }
}

interface FakeConnection {
  readonly createObjectStore: (name: string, options: { keyPath: string }) => void;
  readonly transaction: (name: string, mode: string) => FakeTransaction;
}

function readKey(record: unknown, keyPath: string): string {
  return typeof record === 'object' && record !== null ? String(Reflect.get(record, keyPath)) : '';
}

export function createFakeRecordDatabase(keyPath: string): FakeRecordDatabase {
  const rows = new Map<string, unknown>();
  const createdStores: string[] = [];
  const openings: string[] = [];
  let failures: FakeFailures = {};
  let isSilent = false;

  const settle = (
    target: FailingTarget,
    success: string,
    failure: DOMException | 'unnamed' | undefined,
    failureEvent = 'error',
  ): void => {
    if (isSilent) return;
    queueMicrotask(() => {
      if (failure !== undefined && failure !== 'unnamed') target.failWith(failure);
      target.dispatchEvent(new Event(failure === undefined ? success : failureEvent));
    });
  };

  const store: FakeStore = {
    put: (record) => rows.set(readKey(record, keyPath), structuredClone(record)),
    delete: (key) => rows.delete(key),
    getAll: () => {
      const request = new FakeRequest([...rows.values()]);
      settle(request, 'success', failures.read);
      return request;
    },
  };
  const connection: FakeConnection = {
    createObjectStore: (name, options) => {
      createdStores.push(`${name}:${options.keyPath}`);
    },
    transaction: (_name, mode) => {
      const transaction = new FakeTransaction(store);
      if (mode === 'readwrite')
        settle(transaction, 'complete', failures.write, failures.writeEnds ?? 'error');
      return transaction;
    },
  };

  return {
    rows,
    createdStores,
    openings,
    fail: (next) => {
      failures = next;
    },
    goSilent: () => {
      isSilent = true;
    },
    answerAgain: () => {
      isSilent = false;
    },
    open: (name, version) => {
      openings.push(`${name}@${version}`);
      const request = new FakeRequest(connection);
      if (openings.length === 1)
        queueMicrotask(() => request.dispatchEvent(new Event('upgradeneeded')));
      settle(request, 'success', failures.open);
      return request;
    },
  };
}
