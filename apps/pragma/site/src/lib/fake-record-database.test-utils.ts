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
  readonly closeConnections: () => void;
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
  let closedOpenings = 0;
  let isSilent = false;
  let unanswered: (() => void)[] = [];

  const settle = (
    target: FailingTarget,
    success: string,
    failure: DOMException | 'unnamed' | undefined,
    failureEvent = 'error',
    commit: () => void = () => undefined,
  ): void => {
    const answer = (): void => {
      if (failure !== undefined && failure !== 'unnamed') target.failWith(failure);
      if (failure === undefined) commit();
      target.dispatchEvent(new Event(failure === undefined ? success : failureEvent));
    };
    if (isSilent) unanswered.push(answer);
    else queueMicrotask(answer);
  };

  const createStore = (operations: (() => void)[]): FakeStore => ({
    put: (record) => {
      const copy: unknown = structuredClone(record);
      operations.push(() => rows.set(readKey(copy, keyPath), copy));
    },
    delete: (key) => {
      operations.push(() => rows.delete(key));
    },
    getAll: () => {
      const request = new FakeRequest([...rows.keys()].toSorted().map((key) => rows.get(key)));
      settle(request, 'success', failures.read);
      return request;
    },
  });
  const connection: FakeConnection = {
    createObjectStore: (name, options) => {
      createdStores.push(`${name}:${options.keyPath}`);
    },
    transaction: (_name, mode) => {
      const operations: (() => void)[] = [];
      const transaction = new FakeTransaction(createStore(operations));
      const commit = (): void => {
        for (const operate of operations) operate();
      };
      if (mode === 'readwrite')
        settle(transaction, 'complete', failures.write, failures.writeEnds ?? 'error', commit);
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
    closeConnections: () => {
      closedOpenings = openings.length;
    },
    goSilent: () => {
      isSilent = true;
    },
    answerAgain: () => {
      isSilent = false;
      for (const answer of unanswered) queueMicrotask(answer);
      unanswered = [];
    },
    open: (name, version) => {
      openings.push(`${name}@${version}`);
      const opening = openings.length;
      const request = new FakeRequest<FakeConnection>({
        ...connection,
        transaction: (store, mode) => {
          if (opening <= closedOpenings) throw new DOMException('closed', 'InvalidStateError');
          return connection.transaction(store, mode);
        },
      });
      if (openings.length === 1)
        queueMicrotask(() => request.dispatchEvent(new Event('upgradeneeded')));
      settle(request, 'success', failures.open);
      return request;
    },
  };
}
