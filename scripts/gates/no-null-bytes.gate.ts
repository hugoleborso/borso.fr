import { defineGate, HOLDS, refuseAs } from './runner.core.ts';

const NUL = String.fromCodePoint(0);
const BINARY =
  /\.(?:png|jpg|jpeg|gif|ico|webp|avif|pdf|woff|woff2|ttf|otf|gz|zip|mp3|mp4|webm|wasm)$/u;

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /./u,
  subjects: ({ list }) =>
    list(/./u)
      .filter((path) => !BINARY.test(path))
      .map((at) => ({ at })),
  isTouched: ({ at }, { paths }) => paths.has(at),
  judge: ({ at }, { read }) => (read(at).includes(NUL) ? refuseAs('carries a NUL byte') : HOLDS),
  advice:
    "A NUL byte is legal in a string and invisible in every editor and diff. Find it with: cat -A <file> | grep '\\^@'",
});
