
import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';

import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;

export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Password must contain at least 8 characters');
  }

  const salt = randomBytes(SALT_LENGTH);

  const derivedKey = await scrypt(
    password,
    salt,
    KEY_LENGTH
  );

  return `scrypt:${salt.toString('hex')}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  if (
    typeof password !== 'string' ||
    typeof storedHash !== 'string'
  ) {
    return false;
  }

  const parts = storedHash.split(':');

  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }

  const salt = Buffer.from(parts[1], 'hex');
  const expectedKey = Buffer.from(parts[2], 'hex');

  if (
    salt.length !== SALT_LENGTH ||
    expectedKey.length !== KEY_LENGTH
  ) {
    return false;
  }

  const actualKey = await scrypt(
    password,
    salt,
    KEY_LENGTH
  );

  return timingSafeEqual(actualKey, expectedKey);
}
