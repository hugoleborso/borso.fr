import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  type KeyObject,
  randomBytes,
  sign,
} from 'node:crypto';

type CborValue = number | string | Uint8Array | ReadonlyMap<CborValue, CborValue>;

const USER_PRESENT = 0x01;
const USER_VERIFIED = 0x04;
const ATTESTED_CREDENTIAL = 0x40;
const COSE_KEY_TYPE = 1;
const COSE_ALGORITHM = 3;
const COSE_EC2_KEY_TYPE = 2;
const COSE_RSA_KEY_TYPE = 3;
const COSE_ES256 = -7;
const COSE_RS256 = -257;
const COSE_P256_CURVE = 1;
const RSA_MODULUS_BITS = 2048;

export type KeyAlgorithm = 'ES256' | 'RS256';

function encodeHead(majorType: number, length: number): number[] {
  const prefix = majorType << 5;
  if (length < 24) return [prefix | length];
  if (length < 256) return [prefix | 24, length];
  return [prefix | 25, length >> 8, length & 0xff];
}

function encodeCbor(value: CborValue): number[] {
  if (typeof value === 'number') {
    return value >= 0 ? encodeHead(0, value) : encodeHead(1, -1 - value);
  }
  if (typeof value === 'string') {
    const bytes = [...Buffer.from(value, 'utf8')];
    return [...encodeHead(3, bytes.length), ...bytes];
  }
  if (value instanceof Uint8Array) return [...encodeHead(2, value.length), ...value];
  return [
    ...encodeHead(5, value.size),
    ...[...value].flatMap(([key, entry]) => [...encodeCbor(key), ...encodeCbor(entry)]),
  ];
}

function base64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url');
}

function sha256(data: Uint8Array | string): Buffer {
  return createHash('sha256').update(data).digest();
}

function encodeCounter(counter: number): Buffer {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(counter);
  return bytes;
}

function readJwkPart(publicKey: KeyObject, part: 'x' | 'y' | 'n' | 'e'): Buffer {
  return Buffer.from(publicKey.export({ format: 'jwk' })[part] ?? '', 'base64url');
}

function buildCosePublicKey(algorithm: KeyAlgorithm, publicKey: KeyObject): Uint8Array {
  const coseKeyParameters: [CborValue, CborValue][] =
    algorithm === 'ES256'
      ? [
          [COSE_KEY_TYPE, COSE_EC2_KEY_TYPE],
          [COSE_ALGORITHM, COSE_ES256],
          [-1, COSE_P256_CURVE],
          [-2, readJwkPart(publicKey, 'x')],
          [-3, readJwkPart(publicKey, 'y')],
        ]
      : [
          [COSE_KEY_TYPE, COSE_RSA_KEY_TYPE],
          [COSE_ALGORITHM, COSE_RS256],
          [-1, readJwkPart(publicKey, 'n')],
          [-2, readJwkPart(publicKey, 'e')],
        ];
  return Uint8Array.from(encodeCbor(new Map<CborValue, CborValue>(coseKeyParameters)));
}

export interface AssertionOptions {
  readonly isUserVerified?: boolean;
}

export interface SavedCredential {
  readonly credentialId: string;
  readonly privateKeyPem: string;
  readonly counter: number;
}

function generateKeys(algorithm: KeyAlgorithm) {
  return algorithm === 'ES256'
    ? generateKeyPairSync('ec', { namedCurve: 'P-256' })
    : generateKeyPairSync('rsa', { modulusLength: RSA_MODULUS_BITS });
}

function restoreKeys(saved: SavedCredential) {
  const privateKey = createPrivateKey(saved.privateKeyPem);
  return { privateKey, publicKey: createPublicKey(privateKey) };
}

function encodeClientData(type: string, challenge: string, origin: string): Buffer {
  return Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
}

export interface SoftwareAuthenticator {
  readonly credentialId: string;
  readonly cosePublicKey: Uint8Array;
  readonly save: () => SavedCredential;
  readonly register: (challenge: string, origin: string) => Record<string, unknown>;
  readonly authenticate: (
    challenge: string,
    origin: string,
    options?: AssertionOptions,
  ) => Record<string, unknown>;
}

// @FollowsBlueprint test-fixtures-object-mother
export function createSoftwareAuthenticator(
  relyingPartyId: string,
  algorithm: KeyAlgorithm = 'ES256',
  saved?: SavedCredential,
): SoftwareAuthenticator {
  const { publicKey, privateKey } =
    saved === undefined ? generateKeys(algorithm) : restoreKeys(saved);
  const cosePublicKey = buildCosePublicKey(algorithm, publicKey);
  const credentialId =
    saved === undefined ? randomBytes(16) : Buffer.from(saved.credentialId, 'base64url');
  const relyingPartyHash = sha256(relyingPartyId);
  let counter = saved?.counter ?? 0;
  return {
    credentialId: base64url(credentialId),
    cosePublicKey,
    save: () => ({
      credentialId: base64url(credentialId),
      privateKeyPem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
      counter,
    }),
    register: (challenge, origin) => {
      const credentialIdLength = Buffer.alloc(2);
      credentialIdLength.writeUInt16BE(credentialId.length);
      const authenticatorData = Buffer.concat([
        relyingPartyHash,
        Buffer.from([USER_PRESENT | USER_VERIFIED | ATTESTED_CREDENTIAL]),
        encodeCounter(counter),
        Buffer.alloc(16),
        credentialIdLength,
        credentialId,
        cosePublicKey,
      ]);
      const attestationObject = Uint8Array.from(
        encodeCbor(
          new Map<CborValue, CborValue>([
            ['fmt', 'none'],
            ['attStmt', new Map()],
            ['authData', authenticatorData],
          ]),
        ),
      );
      return {
        id: base64url(credentialId),
        rawId: base64url(credentialId),
        type: 'public-key',
        clientExtensionResults: {},
        response: {
          clientDataJSON: base64url(encodeClientData('webauthn.create', challenge, origin)),
          attestationObject: base64url(attestationObject),
          transports: ['internal', 'pigeon'],
        },
      };
    },
    authenticate: (challenge, origin, { isUserVerified = true } = {}) => {
      counter += 1;
      const authenticatorData = Buffer.concat([
        relyingPartyHash,
        Buffer.from([isUserVerified ? USER_PRESENT | USER_VERIFIED : USER_PRESENT]),
        encodeCounter(counter),
      ]);
      const clientData = encodeClientData('webauthn.get', challenge, origin);
      const signature = sign(
        'sha256',
        Buffer.concat([authenticatorData, sha256(clientData)]),
        privateKey,
      );
      return {
        id: base64url(credentialId),
        rawId: base64url(credentialId),
        type: 'public-key',
        clientExtensionResults: {},
        response: {
          clientDataJSON: base64url(clientData),
          authenticatorData: base64url(authenticatorData),
          signature: base64url(signature),
        },
      };
    },
  };
}
