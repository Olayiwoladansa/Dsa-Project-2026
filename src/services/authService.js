
import { DomainError } from '../domain/errors.js';
import { newId } from '../domain/ids.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { signToken } from '../lib/token.js';

const ALLOWED_ROLES = ['attendee', 'organizer', 'staff'];

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
  };
}

function validateSignup(email, password, role) {
  if (
    typeof email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    throw new DomainError('VALIDATION', 'A valid email address is required');
  }

  if (typeof password !== 'string' || password.length < 8) {
    throw new DomainError(
      'VALIDATION',
      'Password must contain at least 8 characters'
    );
  }

  if (!ALLOWED_ROLES.includes(role)) {
    throw new DomainError(
      'VALIDATION',
      'Role must be attendee, organizer, or staff'
    );
  }
}

export function createAuthService({
  repository,
  tokenSecret = process.env.JWT_SECRET,
}) {
  if (!repository) {
    throw new TypeError('A user repository is required');
  }

  if (!tokenSecret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return {
    async signup({ email, password, role = 'attendee' } = {}) {
      const normalizedEmail =
        typeof email === 'string' ? email.trim().toLowerCase() : email;

      validateSignup(normalizedEmail, password, role);

      const existingUser = await repository.getUserByEmail(normalizedEmail);

      if (existingUser) {
        throw new DomainError(
          'EMAIL_TAKEN',
          'An account with this email already exists'
        );
      }

      const user = {
        id: newId(),
        email: normalizedEmail,
        passwordHash: await hashPassword(password),
        role,
      };

      try {
        await repository.saveUser(user);
      } catch (error) {
        if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
          throw new DomainError(
            'EMAIL_TAKEN',
            'An account with this email already exists'
          );
        }

        throw error;
      }

      return {
        user: publicUser(user),
        token: signToken(user, { secret: tokenSecret }),
      };
    },

    async login({ email, password } = {}) {
      const normalizedEmail =
        typeof email === 'string' ? email.trim().toLowerCase() : '';

      const user = await repository.getUserByEmail(normalizedEmail);

      if (
        !user ||
        typeof password !== 'string' ||
        !(await verifyPassword(password, user.passwordHash))
      ) {
        throw new DomainError(
          'INVALID_CREDENTIALS',
          'Email or password is incorrect'
        );
      }

      return {
        user: publicUser(user),
        token: signToken(user, { secret: tokenSecret }),
      };
    },
  };
}
