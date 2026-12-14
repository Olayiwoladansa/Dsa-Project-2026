
import { DomainError } from '../domain/errors.js';
import { verifyToken } from '../lib/token.js';

export function requireUser(request, { secret = process.env.JWT_SECRET } = {}) {
  const authorization = request.headers.authorization;

  if (
    typeof authorization !== 'string' ||
    !authorization.startsWith('Bearer ')
  ) {
    throw new DomainError(
      'UNAUTHENTICATED',
      'A valid authentication token is required'
    );
  }

  const token = authorization.slice(7).trim();
  const user = verifyToken(token, { secret });

  if (!user) {
    throw new DomainError(
      'UNAUTHENTICATED',
      'A valid authentication token is required'
    );
  }

  return {
    id: user.sub,
    role: user.role,
  };
}

export function requireRole(user, ...allowedRoles) {
  if (!user || !allowedRoles.includes(user.role)) {
    throw new DomainError(
      'FORBIDDEN',
      'You do not have permission to perform this action'
    );
  }

  return user;
}
