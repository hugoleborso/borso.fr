import { Socket } from 'node:net';

const THIS_MACHINE = new Set(['localhost', '127.0.0.1', '::1']);
const CLOSES_EACH_NODE_PROCESS_STARTED_FROM_HERE = `--import=${import.meta.url}`;
const openSocket = Socket.prototype.connect;

function readHost([first, second]) {
  const target = Array.isArray(first) ? first[0] : first;
  if (typeof target !== 'object') return typeof second === 'string' ? second : 'localhost';
  const isFileSocket = Boolean(target.path);
  return isFileSocket ? 'localhost' : (target.host ?? 'localhost');
}

Socket.prototype.connect = function connect(...target) {
  const host = readHost(target);
  if (!THIS_MACHINE.has(host)) {
    throw new Error(`a test reached for ${host}, and a test stays on its machine`);
  }
  return Reflect.apply(openSocket, this, target);
};

const { NODE_OPTIONS = '' } = process.env;
if (!NODE_OPTIONS.includes(CLOSES_EACH_NODE_PROCESS_STARTED_FROM_HERE)) {
  process.env.NODE_OPTIONS = `${NODE_OPTIONS} ${CLOSES_EACH_NODE_PROCESS_STARTED_FROM_HERE}`.trim();
}
