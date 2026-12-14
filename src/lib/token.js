
import {
  createHmac,
  timingSafeEqual,
} from 'node:crypto';

const TOKEN_LIFETIME_SECONDS = 60 * 60; // 1 hour

function encode(value) {
  return Buffer
    .from(JSON.stringify(value))
    .toString('base64url');
}

function createSignature(value, secret) {
  return createHmac('sha256', secret)
    .update(value)
    .digest('base64url');
}

export function signToken(
  user,
  {
    secret = process.env.JWT_SECRET,
    expiresIn = TOKEN_LIFETIME_SECONDS,
    now = Math.floor(Date.now() / 1000),
  } = {}
) {
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  const header = {
    alg: 'HS256',
    typ: 'JWT',
  };

  const payload = {
    sub: user.id,
    role: user.role,
    iat: now,
    exp: now + expiresIn,
  };

  const unsignedToken = `${encode(header)}.${encode(payload)}`;
  const signature = createSignature(unsignedToken, secret);

  return `${unsignedToken}.${signature}`;
}

export function verifyToken(
  token,
  {
    secret = process.env.JWT_SECRET,
    now = Math.floor(Date.now() / 1000),
  } = {}
) {
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  if (typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');

  if (parts.length !== 3) {
    return null;
  }

  try {
    const [encodedHeader, encodedPayload, suppliedSignature] = parts;

    const header = JSON.parse(
      Buffer.from(encodedHeader, 'base64url').toString('utf8')
    );

    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    );

    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      return null;
    }

    const expectedSignature = createSignature(
      `${encodedHeader}.${encodedPayload}`,
      secret
    );

    const expectedBuffer = Buffer.from(expectedSignature);
    const suppliedBuffer = Buffer.from(suppliedSignature);

    if (
      expectedBuffer.length !== suppliedBuffer.length ||
      !timingSafeEqual(expectedBuffer, suppliedBuffer)
    ) {
      return null;
    }

    if (
      typeof payload.sub !== 'string' ||
      typeof payload.role !== 'string' ||
      !Number.isInteger(payload.exp) ||
      payload.exp <= now
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
