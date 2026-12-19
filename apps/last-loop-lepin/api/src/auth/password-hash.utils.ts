import { type BinaryLike, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const HASH_SCHEME = 'scrypt';
const HASH_SEPARATOR = '$';
const KEY_LENGTH_BYTES = 64;
const SALT_BYTES = 16;

const deriveScryptKey = promisify<BinaryLike, BinaryLike, number, Buffer>(scrypt);

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return deriveScryptKey(password, salt, KEY_LENGTH_BYTES);
}

// @FollowsBlueprint utils-pure-module
export async function hashPassword(password: string, salt: Buffer): Promise<string> {
  const key = await deriveKey(password, salt);
  return [HASH_SCHEME, salt.toString('hex'), key.toString('hex')].join(HASH_SEPARATOR);
}

export async function hashWithFreshSalt(password: string): Promise<string> {
  return hashPassword(password, randomBytes(SALT_BYTES));
}

interface StoredHash {
  readonly salt: Buffer;
  readonly key: Buffer;
}

function isHex(text: string): boolean {
  return Buffer.from(text, 'hex').toString('hex') === text;
}

const HASH_PREFIX = `${HASH_SCHEME}${HASH_SEPARATOR}`;

function parseStoredHash(storedHash: string): StoredHash | null {
  if (!storedHash.startsWith(HASH_PREFIX)) return null;
  const saltAndKey = storedHash.slice(HASH_PREFIX.length);
  const separatorIndex = saltAndKey.indexOf(HASH_SEPARATOR);
  const saltHex = saltAndKey.slice(0, separatorIndex);
  const keyHex = saltAndKey.slice(separatorIndex + 1);
  if (!isHex(saltHex) || !isHex(keyHex)) return null;
  const key = Buffer.from(keyHex, 'hex');
  if (key.length !== KEY_LENGTH_BYTES) return null;
  return { salt: Buffer.from(saltHex, 'hex'), key };
}

export async function isPasswordMatchingHash(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const stored = parseStoredHash(storedHash);
  if (stored === null) return false;
  const candidate = await deriveKey(password, stored.salt);
  return timingSafeEqual(candidate, stored.key);
}
